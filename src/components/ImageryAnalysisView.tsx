import React, { useRef, useState } from 'react';
import {
  Camera,
  Upload,
  ScanSearch,
  Building2,
  Users,
  Truck,
  Waves,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { ImageryAnalysisReport, ImageryDetection, RuralVillage } from '../types/disaster';
import { StatusBadge } from './StatusBadge';

interface ImageryAnalysisViewProps {
  village: RuralVillage;
  onUpdateImagery: (villageId: string, updated: ImageryAnalysisReport) => void;
}

const CATEGORY_COLORS: Record<string, { border: string; bg: string; tagBg: string }> = {
  'Damaged Building': {
    border: 'border-red-500',
    bg: 'bg-red-500/15',
    tagBg: 'bg-red-600 text-white',
  },
  'Stranded People': {
    border: 'border-amber-400',
    bg: 'bg-amber-400/20',
    tagBg: 'bg-amber-500 text-slate-950',
  },
  'Stranded Vehicle': {
    border: 'border-blue-400',
    bg: 'bg-blue-500/15',
    tagBg: 'bg-blue-600 text-white',
  },
  'Blocked Road / Flood Hazard': {
    border: 'border-orange-500',
    bg: 'bg-orange-500/15',
    tagBg: 'bg-orange-600 text-white',
  },
};

export const ImageryAnalysisView: React.FC<ImageryAnalysisViewProps> = ({
  village,
  onUpdateImagery,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showOverlays, setShowOverlays] = useState(true);
  const [activeDetectionId, setActiveDetectionId] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [uploadedPreview, setUploadedPreview] = useState<{
    dataUrl: string;
    base64: string;
    mimeType: string;
    fileName: string;
  } | null>(null);
  const [imgLoadFailed, setImgLoadFailed] = useState(false);

  const report = village.imagery;
  const activeImageSrc = uploadedPreview ? uploadedPreview.dataUrl : report.imageUrl;

  const filteredDetections = report.detections.filter((det) =>
    selectedCategory === 'All' ? true : det.category === selectedCategory
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : '';
      setUploadedPreview({
        dataUrl: result,
        base64,
        mimeType: file.type || 'image/jpeg',
        fileName: file.name,
      });
      setImgLoadFailed(false);
      setAnalysisError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleRunVisionAnalysis = async () => {
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch('/api/analyze-imagery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: uploadedPreview?.base64,
          mimeType: uploadedPreview?.mimeType,
          imageUrl: uploadedPreview ? undefined : report.imageUrl,
          villageName: village.name,
          disasterType: village.disasterType,
          sectorName: uploadedPreview ? uploadedPreview.fileName : report.captureTitle,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Vision analysis request failed.');
      }

      const nextReport: ImageryAnalysisReport = {
        ...report,
        captureTitle: uploadedPreview ? `Uploaded Aerial Frame — ${uploadedPreview.fileName}` : report.captureTitle,
        captureSource: uploadedPreview ? 'Custom Drone / Satellite Upload · AI Scanned' : `${report.captureSource} · AI Re-Scanned`,
        capturedAt: 'Analyzed just now',
        imageUrl: uploadedPreview ? uploadedPreview.dataUrl : report.imageUrl,
        damagedBuildingsCount: Number(data.damagedBuildingsCount ?? report.damagedBuildingsCount),
        strandedPeopleCount: Number(data.strandedPeopleCount ?? report.strandedPeopleCount),
        strandedVehiclesCount: Number(data.strandedVehiclesCount ?? report.strandedVehiclesCount),
        floodedAreaPercent: Number(data.floodedAreaPercent ?? report.floodedAreaPercent),
        estimatedDamageUsd: String(data.estimatedDamageUsd || report.estimatedDamageUsd),
        severitySummary: String(data.severitySummary || report.severitySummary),
        recommendedImmediateAction: String(data.recommendedImmediateAction || report.recommendedImmediateAction),
        detections: Array.isArray(data.detections) ? data.detections : report.detections,
      };

      onUpdateImagery(village.id, nextReport);
      setActiveDetectionId(nextReport.detections[0]?.id || null);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to complete AI image analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const categories = ['All', 'Damaged Building', 'Stranded People', 'Stranded Vehicle', 'Blocked Road / Flood Hazard'];

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 tp-card-3d">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Satellite & Drone Damage Inspection — {village.name}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {report.captureTitle} · {report.captureSource} · {report.capturedAt}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Drone / Satellite Photo
          </button>

          {uploadedPreview && (
            <button
              type="button"
              onClick={() => {
                setUploadedPreview(null);
                setAnalysisError(null);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Sample Frame
            </button>
          )}

          <button
            type="button"
            onClick={handleRunVisionAnalysis}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ScanSearch className="w-3.5 h-3.5" />
            {isAnalyzing ? 'Analyzing Frame...' : 'Run AI Vision Detection'}
          </button>
        </div>
      </div>

      {analysisError && (
        <div className="flex items-start gap-2.5 p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-800 dark:text-red-200">
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">AI Vision Analysis Unavailable</p>
            <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">{analysisError}</p>
          </div>
        </div>
      )}

      {/* Damage Estimation Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 tp-card-3d">
        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Damaged Buildings</span>
            <Building2 className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
            {report.damagedBuildingsCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Detected structures</div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Stranded People</span>
            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
            {report.strandedPeopleCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Visible in sector frame</div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Stranded Vehicles</span>
            <Truck className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
            {report.strandedVehiclesCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Immobilized units</div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Flood / Hazard Cover</span>
            <Waves className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
            {report.floodedAreaPercent}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Of surveyed footprint</div>
        </div>

        <div className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Estimated Sector Loss</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
            {report.estimatedDamageUsd}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Structural & crop impact</div>
        </div>
      </div>

      {/* Main Split: Annotated Imagery Viewport + Detection List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Imagery Canvas */}
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-md border border-slate-200 dark:border-slate-700">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowOverlays((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showOverlays ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showOverlays ? 'Hide Boxes' : 'Show Boxes'}
            </button>
          </div>

          <div className="relative w-full aspect-video bg-slate-950 overflow-hidden">
            {imgLoadFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-300 p-6 text-center">
                <Camera className="w-10 h-10 mb-2 text-slate-400" />
                <p className="text-sm font-medium">{report.captureTitle}</p>
                <p className="text-xs text-slate-400 mt-1">Aerial survey preview unavailable</p>
              </div>
            ) : (
              <img
                src={activeImageSrc}
                alt={`Aerial disaster survey of ${village.name}`}
                referrerPolicy="no-referrer"
                onError={() => setImgLoadFailed(true)}
                className="w-full h-full object-cover select-none"
              />
            )}

            {/* Detection Bounding Boxes */}
            {showOverlays &&
              !isAnalyzing &&
              filteredDetections.map((det: ImageryDetection) => {
                const top = Math.max(0, Math.min(95, det.box.ymin / 10));
                const left = Math.max(0, Math.min(95, det.box.xmin / 10));
                const height = Math.max(4, Math.min(100 - top, (det.box.ymax - det.box.ymin) / 10));
                const width = Math.max(4, Math.min(100 - left, (det.box.xmax - det.box.xmin) / 10));
                const style = CATEGORY_COLORS[det.category] || CATEGORY_COLORS['Blocked Road / Flood Hazard'];
                const isActive = activeDetectionId === det.id;

                return (
                  <button
                    key={det.id}
                    type="button"
                    onClick={() => setActiveDetectionId(det.id)}
                    style={{
                      top: `${top}%`,
                      left: `${left}%`,
                      width: `${width}%`,
                      height: `${height}%`,
                    }}
                    className={`absolute border-2 ${style.border} ${style.bg} transition-opacity cursor-pointer ${
                      isActive ? 'ring-2 ring-white z-20' : 'opacity-85 hover:opacity-100 z-10'
                    }`}
                  >
                    <span
                      className={`absolute -top-6 left-0 px-1.5 py-0.5 text-[11px] font-medium rounded-xs whitespace-nowrap shadow-sm ${style.tagBg}`}
                    >
                      {det.label} · {det.confidence}%
                    </span>
                  </button>
                );
              })}

            {isAnalyzing && (
              <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs flex flex-col items-center justify-center text-white z-30">
                <ScanSearch className="w-8 h-8 animate-pulse mb-2" />
                <p className="text-sm font-medium">Scanning aerial imagery for structures, people, and vehicles...</p>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Assessment Summary</div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{report.severitySummary}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Immediate Field Action:</span>{' '}
              {report.recommendedImmediateAction}
            </p>
          </div>
        </div>

        {/* Detections Breakdown Table */}
        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Detected Objects & Hazards</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {filteredDetections.length} targets
            </span>
          </div>

          {filteredDetections.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No detections match the selected category filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredDetections.map((det) => {
                const isSelected = activeDetectionId === det.id;
                return (
                  <button
                    key={det.id}
                    type="button"
                    onClick={() => setActiveDetectionId(det.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/70 dark:bg-cyan-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{det.label}</span>
                      <StatusBadge
                        label={det.severity}
                        tone={det.severity === 'Critical' ? 'Critical' : 'High'}
                      />
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {det.category} · {det.confidence}% confidence
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{det.details}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
