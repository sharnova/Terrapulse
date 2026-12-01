import React, { useMemo, useState } from 'react';
import {
  Users,
  Stethoscope,
  Truck,
  Droplets,
  Package,
  Home,
  Lock,
  ShieldCheck,
  Plus,
  Search,
  Minus,
  Pencil,
  X,
} from 'lucide-react';
import {
  ResourceAllocationItem,
  ResourceCategory,
  ResourceOperationalStatus,
  RuralVillage,
} from '../types/disaster';
import { StatusBadge } from './StatusBadge';

interface ResourceAllocationViewProps {
  village: RuralVillage;
  onUpdateResource: (villageId: string, updatedItem: ResourceAllocationItem) => void;
  onAddResource: (villageId: string, newItem: ResourceAllocationItem) => void;
}

const CATEGORIES: ResourceCategory[] = [
  'Rescue Teams',
  'Medical Support Units',
  'Emergency Vehicles',
  'Food & Water Supplies',
  'Relief Kits',
  'Temporary Shelters',
];

const STATUS_OPTIONS: ResourceOperationalStatus[] = [
  'Available',
  'Assigned',
  'Partially Allocated',
  'Low Stock',
  'Maintenance',
];

const CATEGORY_ICONS: Record<ResourceCategory, React.ReactNode> = {
  'Rescue Teams': <Users className="w-4 h-4 text-slate-700" />,
  'Medical Support Units': <Stethoscope className="w-4 h-4 text-red-600" />,
  'Emergency Vehicles': <Truck className="w-4 h-4 text-blue-600" />,
  'Food & Water Supplies': <Droplets className="w-4 h-4 text-sky-600" />,
  'Relief Kits': <Package className="w-4 h-4 text-amber-600" />,
  'Temporary Shelters': <Home className="w-4 h-4 text-emerald-600" />,
};

function getStatusTone(status: ResourceOperationalStatus) {
  switch (status) {
    case 'Available':
      return 'Clear';
    case 'Assigned':
      return 'Water';
    case 'Partially Allocated':
      return 'High';
    case 'Low Stock':
      return 'Critical';
    case 'Maintenance':
      return 'Neutral';
  }
}

export const ResourceAllocationView: React.FC<ResourceAllocationViewProps> = ({
  village,
  onUpdateResource,
  onAddResource,
}) => {
  const [isAuthorizedCoordinator, setIsAuthorizedCoordinator] = useState(true);
  const [coordinatorName, setCoordinatorName] = useState('R. Verma (District Coordinator)');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ResourceCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ResourceOperationalStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state for editing or adding a resource item
  const [editingItem, setEditingItem] = useState<ResourceAllocationItem | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);

  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<ResourceCategory>('Rescue Teams');
  const [formUnitLabel, setFormUnitLabel] = useState('units');
  const [formTotal, setFormTotal] = useState(10);
  const [formAssigned, setFormAssigned] = useState(0);
  const [formStatus, setFormStatus] = useState<ResourceOperationalStatus>('Available');
  const [formZoneId, setFormZoneId] = useState<string>('');
  const [formNotes, setFormNotes] = useState('');

  const categorySummary = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const items = village.resources.filter((r) => r.category === cat);
      const available = items.reduce((sum, i) => sum + i.totalAvailable, 0);
      const assigned = items.reduce((sum, i) => sum + i.assignedCount, 0);
      const remaining = Math.max(0, available - assigned);
      const unitLabel = items[0]?.unitLabel || 'units';
      const utilizationPct = available > 0 ? Math.round((assigned / available) * 100) : 0;
      return {
        category: cat,
        available,
        assigned,
        remaining,
        unitLabel,
        utilizationPct,
        lowStockCount: items.filter((i) => i.status === 'Low Stock').length,
      };
    });
  }, [village.resources]);

  const totals = useMemo(() => {
    const lowStockItems = village.resources.filter((r) => r.status === 'Low Stock').length;
    const fullyAssignedItems = village.resources.filter((r) => r.status === 'Assigned').length;
    const personnelAndFleetAvailable = village.resources
      .filter((r) =>
        ['Rescue Teams', 'Medical Support Units', 'Emergency Vehicles'].includes(r.category)
      )
      .reduce((acc, r) => acc + r.totalAvailable, 0);
    const personnelAndFleetAssigned = village.resources
      .filter((r) =>
        ['Rescue Teams', 'Medical Support Units', 'Emergency Vehicles'].includes(r.category)
      )
      .reduce((acc, r) => acc + r.assignedCount, 0);
    const suppliesAndShelterRemaining = village.resources
      .filter((r) =>
        ['Food & Water Supplies', 'Relief Kits', 'Temporary Shelters'].includes(r.category)
      )
      .reduce((acc, r) => acc + Math.max(0, r.totalAvailable - r.assignedCount), 0);

    return {
      totalBatches: village.resources.length,
      lowStockItems,
      fullyAssignedItems,
      personnelAndFleetAvailable,
      personnelAndFleetAssigned,
      personnelAndFleetRemaining: Math.max(0, personnelAndFleetAvailable - personnelAndFleetAssigned),
      suppliesAndShelterRemaining,
    };
  }, [village.resources]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return village.resources.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.assignedZoneName.toLowerCase().includes(q);
      return matchesCat && matchesStatus && matchesSearch;
    });
  }, [village.resources, selectedCategory, statusFilter, searchQuery]);

  const computeAutoStatus = (
    total: number,
    assigned: number,
    currentStatus: ResourceOperationalStatus
  ): ResourceOperationalStatus => {
    if (currentStatus === 'Maintenance') return 'Maintenance';
    const remaining = Math.max(0, total - assigned);
    if (assigned === 0) return 'Available';
    if (remaining === 0) return 'Assigned';
    if (total > 0 && remaining / total <= 0.2) return 'Low Stock';
    return 'Partially Allocated';
  };

  const handleAdjustAssigned = (item: ResourceAllocationItem, delta: number) => {
    if (!isAuthorizedCoordinator) return;
    const step = item.totalAvailable >= 100 ? delta * 25 : delta;
    const nextAssigned = Math.max(0, Math.min(item.totalAvailable, item.assignedCount + step));
    const nextStatus = computeAutoStatus(item.totalAvailable, nextAssigned, item.status);
    onUpdateResource(village.id, {
      ...item,
      assignedCount: nextAssigned,
      status: nextStatus,
      lastUpdatedBy: coordinatorName,
      lastUpdatedAt: 'Just now',
    });
  };

  const handleStatusChange = (item: ResourceAllocationItem, nextStatus: ResourceOperationalStatus) => {
    if (!isAuthorizedCoordinator) return;
    onUpdateResource(village.id, {
      ...item,
      status: nextStatus,
      lastUpdatedBy: coordinatorName,
      lastUpdatedAt: 'Just now',
    });
  };

  const handleZoneChange = (item: ResourceAllocationItem, zoneId: string) => {
    if (!isAuthorizedCoordinator) return;
    const zone = village.riskZones.find((z) => z.id === zoneId);
    onUpdateResource(village.id, {
      ...item,
      assignedZoneId: zone ? zone.id : null,
      assignedZoneName: zone ? zone.name : 'Central Staging Depot',
      lastUpdatedBy: coordinatorName,
      lastUpdatedAt: 'Just now',
    });
  };

  const openEditModal = (item: ResourceAllocationItem) => {
    setIsAddingNew(false);
    setEditingItem(item);
    setFormName(item.name);
    setFormCategory(item.category);
    setFormUnitLabel(item.unitLabel);
    setFormTotal(item.totalAvailable);
    setFormAssigned(item.assignedCount);
    setFormStatus(item.status);
    setFormZoneId(item.assignedZoneId || '');
    setFormNotes(item.notes);
  };

  const openAddModal = () => {
    setEditingItem(null);
    setIsAddingNew(true);
    setFormName('');
    setFormCategory(selectedCategory === 'All' ? 'Food & Water Supplies' : selectedCategory);
    setFormUnitLabel('packs');
    setFormTotal(200);
    setFormAssigned(0);
    setFormStatus('Available');
    setFormZoneId(village.riskZones[0]?.id || '');
    setFormNotes('');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthorizedCoordinator || !formName.trim()) return;

    const safeTotal = Math.max(1, Number(formTotal) || 1);
    const safeAssigned = Math.max(0, Math.min(safeTotal, Number(formAssigned) || 0));
    const zone = village.riskZones.find((z) => z.id === formZoneId);

    const payload: ResourceAllocationItem = {
      id: editingItem ? editingItem.id : `res-${Date.now()}`,
      name: formName.trim(),
      category: formCategory,
      unitLabel: formUnitLabel.trim() || 'units',
      totalAvailable: safeTotal,
      assignedCount: safeAssigned,
      status: formStatus,
      assignedZoneId: zone ? zone.id : null,
      assignedZoneName: zone ? zone.name : 'Central Staging Depot',
      lastUpdatedBy: coordinatorName,
      lastUpdatedAt: 'Just now',
      notes: formNotes.trim() || 'Updated via Smart Resource Allocation console.',
    };

    if (editingItem) {
      onUpdateResource(village.id, payload);
    } else {
      onAddResource(village.id, payload);
    }

    setEditingItem(null);
    setIsAddingNew(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Coordinator Authorization & Summary Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Smart Resource Allocation — {village.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Track available, assigned, and remaining response teams, vehicles, medical units, supplies, and shelters.
            </p>
          </div>

          {/* Coordinator Role & Authorization Control */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setIsAuthorizedCoordinator(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isAuthorizedCoordinator
                    ? 'bg-slate-900 dark:tp-accent-btn text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Authorized Coordinator
              </button>
              <button
                type="button"
                onClick={() => setIsAuthorizedCoordinator(false)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !isAuthorizedCoordinator
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                Observer (Read-Only)
              </button>
            </div>

            {isAuthorizedCoordinator && (
              <select
                aria-label="Active Authorized Coordinator"
                value={coordinatorName}
                onChange={(e) => setCoordinatorName(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
              >
                <option value="R. Verma (District Coordinator)">R. Verma · District Coordinator</option>
                <option value="Dr. S. Mishra (Medical Lead)">Dr. S. Mishra · Medical Lead</option>
                <option value="A. Nair (Field Ops Commander)">A. Nair · Field Ops Commander</option>
              </select>
            )}
          </div>
        </div>

        {/* 4-Column Overall Resource Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Teams & Fleet Available</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {totals.personnelAndFleetAvailable}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
              {totals.personnelAndFleetAssigned} assigned · {totals.personnelAndFleetRemaining} remaining
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Supplies & Shelter Remaining</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {totals.suppliesAndShelterRemaining.toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Rations, relief kits & shelter beds ready
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Fully Assigned Lines</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {totals.fullyAssignedItems} / {totals.totalBatches}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Active deployments across {village.riskZones.length} zones
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Low-Stock Warnings</div>
            <div
              className={`mt-1 text-2xl font-bold font-mono-tabular ${
                totals.lowStockItems > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {totals.lowStockItems}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {totals.lowStockItems > 0 ? 'Replenishment convoy advised' : 'All categories adequately stocked'}
            </div>
          </div>
        </div>
      </div>

      {/* 6 Resource Categories Overview Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categorySummary.map((cat) => {
          const isSelected = selectedCategory === cat.category;
          const barColor =
            cat.utilizationPct >= 85
              ? 'bg-red-600'
              : cat.utilizationPct >= 65
                ? 'bg-amber-500'
                : 'bg-cyan-500';

          return (
            <button
              key={cat.category}
              type="button"
              onClick={() =>
                setSelectedCategory((prev) => (prev === cat.category ? 'All' : cat.category))
              }
              className={`text-left p-4 rounded-lg border transition-colors cursor-pointer tp-card-3d ${
                isSelected
                  ? 'bg-slate-900 dark:bg-cyan-950/60 border-slate-900 dark:border-cyan-500 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`p-1.5 rounded border ${
                      isSelected
                        ? 'bg-slate-800 dark:bg-cyan-900/60 border-slate-700 dark:border-cyan-700 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {CATEGORY_ICONS[cat.category]}
                  </span>
                  <span className="text-sm font-semibold truncate">{cat.category}</span>
                </div>
                <span
                  className={`text-xs font-mono-tabular ${
                    isSelected ? 'text-slate-300 dark:text-cyan-200' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {cat.utilizationPct}% allocated
                </span>
              </div>

              {/* Available / Assigned / Remaining Trio */}
              <div className="mt-3 grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-200/20 dark:border-slate-700/60">
                <div>
                  <div className={`text-[11px] ${isSelected ? 'text-slate-400 dark:text-cyan-200/80' : 'text-slate-500 dark:text-slate-400'}`}>
                    Available
                  </div>
                  <div className="text-sm font-semibold font-mono-tabular">
                    {cat.available.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className={`text-[11px] ${isSelected ? 'text-slate-400 dark:text-cyan-200/80' : 'text-slate-500 dark:text-slate-400'}`}>
                    Assigned
                  </div>
                  <div className="text-sm font-semibold font-mono-tabular">
                    {cat.assigned.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className={`text-[11px] ${isSelected ? 'text-slate-400 dark:text-cyan-200/80' : 'text-slate-500 dark:text-slate-400'}`}>
                    Remaining
                  </div>
                  <div
                    className={`text-sm font-semibold font-mono-tabular ${
                      cat.remaining === 0
                        ? 'text-red-500 dark:text-red-400'
                        : isSelected
                          ? 'text-emerald-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {cat.remaining.toLocaleString()}
                  </div>
                </div>
              </div>

              <div
                className={`mt-2.5 h-1.5 w-full rounded-full overflow-hidden ${
                  isSelected ? 'bg-slate-800 dark:bg-slate-950' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                <div
                  className={`h-full ${isSelected ? 'bg-cyan-400' : barColor}`}
                  style={{ width: `${Math.min(100, cat.utilizationPct)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Resource Allocation Management Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by resource category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as 'All' | ResourceCategory)}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="All">All 6 Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by operational status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | ResourceOperationalStatus)}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search resource or zone..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!isAuthorizedCoordinator && (
              <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                Read-Only Mode · Switch to Authorized Coordinator to edit
              </span>
            )}
            <button
              type="button"
              onClick={openAddModal}
              disabled={!isAuthorizedCoordinator}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Resource Stock
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Resource & Notes</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3 text-right">Available</th>
                <th className="py-3 px-3 text-right">Assigned</th>
                <th className="py-3 px-3 text-right">Remaining</th>
                <th className="py-3 px-3">Assigned Zone</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Coordinator Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filteredResources.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No resources match the current filters.
                  </td>
                </tr>
              ) : (
                filteredResources.map((item) => {
                  const remaining = Math.max(0, item.totalAvailable - item.assignedCount);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.notes}</div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                          Updated by {item.lastUpdatedBy} · {item.lastUpdatedAt}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {item.category}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono-tabular text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {item.totalAvailable.toLocaleString()}{' '}
                        <span className="text-slate-400 dark:text-slate-500 text-xs">{item.unitLabel}</span>
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono-tabular whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isAuthorizedCoordinator && (
                            <button
                              type="button"
                              onClick={() => handleAdjustAssigned(item, -1)}
                              disabled={item.assignedCount <= 0}
                              className="p-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                              aria-label={`Decrease assigned ${item.name}`}
                            >
                              <Minus className="w-3 h-3 text-slate-700 dark:text-slate-200" />
                            </button>
                          )}
                          <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 min-w-[36px] text-right">
                            {item.assignedCount.toLocaleString()}
                          </span>
                          {isAuthorizedCoordinator && (
                            <button
                              type="button"
                              onClick={() => handleAdjustAssigned(item, 1)}
                              disabled={item.assignedCount >= item.totalAvailable}
                              className="p-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                              aria-label={`Increase assigned ${item.name}`}
                            >
                              <Plus className="w-3 h-3 text-slate-700 dark:text-slate-200" />
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono-tabular text-xs sm:text-sm font-semibold whitespace-nowrap">
                        <span
                          className={
                            remaining === 0
                              ? 'text-red-600 dark:text-red-400'
                              : remaining / Math.max(1, item.totalAvailable) <= 0.2
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }
                        >
                          {remaining.toLocaleString()}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        {isAuthorizedCoordinator ? (
                          <select
                            aria-label={`Assign zone for ${item.name}`}
                            value={item.assignedZoneId || ''}
                            onChange={(e) => handleZoneChange(item, e.target.value)}
                            className="w-44 px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
                          >
                            <option value="">Central Staging Depot</option>
                            {village.riskZones.map((zone) => (
                              <option key={zone.id} value={zone.id}>
                                {zone.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-700 dark:text-slate-300">{item.assignedZoneName}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        {isAuthorizedCoordinator ? (
                          <select
                            aria-label={`Update status for ${item.name}`}
                            value={item.status}
                            onChange={(e) =>
                              handleStatusChange(item, e.target.value as ResourceOperationalStatus)
                            }
                            className="px-2 py-1 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StatusBadge label={item.status} tone={getStatusTone(item.status)} />
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          disabled={!isAuthorizedCoordinator}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Update
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Update Resource Allocation Modal */}
      {(editingItem || isAddingNew) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? 'Update Resource Allocation' : 'Add Resource Stock'}
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-hidden tp-card-3d">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingItem ? `Update Allocation — ${editingItem.name}` : 'Add Resource Stock'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsAddingNew(false);
                }}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Resource Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Solar Water Filtration Units"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ResourceCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Unit Label</label>
                  <input
                    type="text"
                    required
                    value={formUnitLabel}
                    onChange={(e) => setFormUnitLabel(e.target.value)}
                    placeholder="squads, vehicles, packs, beds"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Total Available</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formTotal}
                    onChange={(e) => setFormTotal(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Assigned</label>
                  <input
                    type="number"
                    min={0}
                    max={formTotal}
                    required
                    value={formAssigned}
                    onChange={(e) => setFormAssigned(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Remaining</label>
                  <div className="px-3 py-2 text-sm font-mono-tabular font-semibold bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100">
                    {Math.max(0, formTotal - formAssigned).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Operational Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ResourceOperationalStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Target Zone</label>
                  <select
                    value={formZoneId}
                    onChange={(e) => setFormZoneId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  >
                    <option value="">Central Staging Depot</option>
                    {village.riskZones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Coordinator Notes</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Deployment details, convoy ETA, or stock condition..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setIsAddingNew(false);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Save Resource Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
