import {
  AlertCircle,
  BookOpen,
  Calculator,
  Download,
  Hammer,
  Layers,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildCostBoqCsv,
  calculateResearchCostEstimate,
  COST_REGION_CONFIGS,
  type CostRegionCode,
  type FinishQualityTier,
} from '@/features/cost-estimator/costEstimator';
import { MATERIAL_CATALOG } from '@/engine/materials/catalog';
import { useProjectStore } from '@/store/useProjectStore';

interface CostEstimatorModalProps {
  open: boolean;
  onClose: () => void;
}

type CostModalTab = 'stages' | 'materials' | 'methodology';

export function CostEstimatorModal({ open, onClose }: CostEstimatorModalProps) {
  const project = useProjectStore((s) => s.project);
  const [region, setRegion] = useState<CostRegionCode>('IN');
  const [cityIndexId, setCityIndexId] = useState<string>('in-tier2');
  const [tier, setTier] = useState<FinishQualityTier>('standard');
  const [customRateInput, setCustomRateInput] = useState<string>('');
  const [contingencyPercent, setContingencyPercent] = useState<number>(5);
  const [includeDesignPermits, setIncludeDesignPermits] = useState<boolean>(true);
  const [includeInteriorFurniture, setIncludeInteriorFurniture] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<CostModalTab>('stages');

  const regionCfg = COST_REGION_CONFIGS[region];

  const handleRegionChange = (nextRegion: CostRegionCode) => {
    setRegion(nextRegion);
    const nextCfg = COST_REGION_CONFIGS[nextRegion];
    const defaultCity = nextCfg.cityIndexes[Math.min(1, nextCfg.cityIndexes.length - 1)];
    setCityIndexId(defaultCity.id);
    setCustomRateInput('');
  };

  const parsedCustomRate = useMemo(() => {
    const num = Number(customRateInput);
    return customRateInput.trim() !== '' && Number.isFinite(num) && num > 0 ? num : undefined;
  }, [customRateInput]);

  const estimate = useMemo(
    () =>
      calculateResearchCostEstimate(project, {
        region,
        cityIndexId,
        tier,
        customRatePerSqFt: parsedCustomRate,
        contingencyPercent,
        includeDesignPermits,
        includeInteriorFurniture,
      }),
    [
      project,
      region,
      cityIndexId,
      tier,
      parsedCustomRate,
      contingencyPercent,
      includeDesignPermits,
      includeInteriorFurniture,
    ]
  );

  if (!open) return null;

  const locale = region === 'IN' ? 'en-IN' : 'en-US';
  const fmtMoney = (n: number) =>
    `${estimate.currencySymbol}${Math.round(n).toLocaleString(locale)}`;

  const handleDownloadBoqCsv = () => {
    const csv = buildCostBoqCsv(project, estimate);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (project.name || 'archivision-house')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    a.download = `${slug}-boq-cost-estimate.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Calculator className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Research-Based Construction Cost & Quantity Takeoff (BOQ)
              </h2>
              <p className="text-[11px] text-slate-400">
                {project.name} • Direct 3D geometry takeoff calibrated to {estimate.sourceCitation.sourceName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadBoqCsv}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-600/50 bg-emerald-600/15 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-600/25"
              title="Download itemized Bill of Quantities CSV"
            >
              <Download className="h-3.5 w-3.5" />
              Export BOQ (.csv)
            </button>
            <button
              onClick={onClose}
              aria-label="Close cost estimator"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Calibration Controls */}
          <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="text-[11px] font-medium text-slate-400">
                Country & Benchmark Standard
              </span>
              <select
                value={region}
                onChange={(e) => handleRegionChange(e.target.value as CostRegionCode)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                {Object.values(COST_REGION_CONFIGS).map((cfg) => (
                  <option key={cfg.code} value={cfg.code}>
                    {cfg.name} ({cfg.currencySymbol})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-medium text-slate-400">
                City / Regional Cost Index
              </span>
              <select
                value={cityIndexId}
                onChange={(e) => setCityIndexId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                {regionCfg.cityIndexes.map((idx) => (
                  <option key={idx.id} value={idx.id}>
                    {idx.label} ({idx.multiplier.toFixed(2)}×)
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-medium text-slate-400">
                Specification Grade
              </span>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as FinishQualityTier)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="economy">Economy / Basic</option>
                <option value="standard">Standard (Class B / Avg)</option>
                <option value="premium">Premium (Class A / Custom)</option>
                <option value="luxury">Luxury / Architectural</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-medium text-slate-400">
                Rate Override ({estimate.currencySymbol}/sq ft)
              </span>
              <input
                type="number"
                min={20}
                max={50000}
                placeholder={`Benchmark: ${estimate.sourceCitation.benchmarkRatePerSqFt}`}
                value={customRateInput}
                onChange={(e) => setCustomRateInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </label>
          </div>

          {/* Scope Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/40 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={includeDesignPermits}
                  onChange={(e) => setIncludeDesignPermits(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-sky-500"
                />
                Architecture, Structural & Permits (+5.5%)
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={includeInteriorFurniture}
                  onChange={(e) => setIncludeInteriorFurniture(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-sky-500"
                />
                Placed 3D Furniture & Appliances ({estimate.takeoff.furnitureCount} items)
              </label>
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Contingency:</span>
              {[0, 5, 7, 10].map((pct) => (
                <button
                  key={pct}
                  onClick={() => setContingencyPercent(pct)}
                  className={`rounded-md px-2 py-0.5 font-medium transition ${
                    contingencyPercent === pct
                      ? 'bg-amber-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {/* Executive Summary KPI Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                Hard Construction Cost (Civil + MEP + Finishes)
              </div>
              <div className="mt-1 text-xl font-bold text-white">
                {fmtMoney(estimate.hardConstructionCost)}
              </div>
              <div className="mt-1 text-[11px] text-sky-300">
                {estimate.currencySymbol}
                {estimate.costPerSqFtHard.toLocaleString(locale)}/sq ft •{' '}
                {estimate.currencySymbol}
                {estimate.costPerSqMHard.toLocaleString(locale)}/m²
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <div className="text-[11px] font-medium text-amber-200">
                All-In Project Budget (with Soft Costs & Buffer)
              </div>
              <div className="mt-1 text-xl font-bold text-amber-300">
                {fmtMoney(estimate.grandTotalCost)}
              </div>
              <div className="mt-1 text-[11px] text-amber-200/80">
                {estimate.currencySymbol}
                {estimate.costPerSqFtAllIn.toLocaleString(locale)}/sq ft all-in • Date:{' '}
                {estimate.rateDate}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                3D Measured Built-Up Area & Resource Split
              </div>
              <div className="mt-1 text-base font-bold text-white">
                {Math.round(estimate.takeoff.builtUpAreaSqFt).toLocaleString()} sq ft{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({estimate.takeoff.builtUpAreaSqM.toFixed(1)} m²)
                </span>
              </div>
              <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="bg-sky-400"
                  style={{ width: `${estimate.resourceBreakdown.materialsPercent}%` }}
                  title={`Materials ${estimate.resourceBreakdown.materialsPercent}%`}
                />
                <div
                  className="bg-emerald-400"
                  style={{ width: `${estimate.resourceBreakdown.labourPercent}%` }}
                  title={`Labour ${estimate.resourceBreakdown.labourPercent}%`}
                />
                <div
                  className="bg-amber-400"
                  style={{ width: `${estimate.resourceBreakdown.overheadsPercent}%` }}
                  title={`Overheads ${estimate.resourceBreakdown.overheadsPercent}%`}
                />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span className="text-sky-300">
                  Mat {estimate.resourceBreakdown.materialsPercent}%
                </span>
                <span className="text-emerald-300">
                  Labour {estimate.resourceBreakdown.labourPercent}%
                </span>
                <span className="text-amber-300">
                  Overhead {estimate.resourceBreakdown.overheadsPercent}%
                </span>
              </div>
            </div>
          </div>

          {/* Sub-navigation Tabs */}
          <div className="flex items-center gap-1.5 border-b border-slate-800 pb-2">
            <button
              onClick={() => setActiveTab('stages')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'stages'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Stage-Wise BOQ Breakdown
            </button>
            <button
              onClick={() => setActiveTab('materials')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'materials'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Hammer className="h-3.5 w-3.5" />
              Civil Material Takeoff
            </button>
            <button
              onClick={() => setActiveTab('methodology')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'methodology'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Research & Basis
            </button>
          </div>

          {/* TAB 1: Stage-Wise Breakdown */}
          {activeTab === 'stages' && (
            <div className="space-y-3">
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                {estimate.stages.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-lg border border-slate-800/70 bg-slate-900/60 p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-100">{st.stage}</div>
                        <div className="text-[11px] text-slate-400">{st.scopeSummary}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-white">{fmtMoney(st.cost)}</div>
                        <div className="text-[10px] text-slate-400">
                          {st.unitRateLabel} • {st.sharePercent}%
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-sky-500"
                          style={{ width: `${Math.min(100, st.sharePercent * 2.2)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-slate-300">
                        {st.quantityLabel}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Add-ons: Furnishing, Design & Contingency */}
                <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>
                      Hard Building Construction Subtotal ({estimate.costPerSqFtHard.toLocaleString(locale)}{' '}
                      {estimate.currencySymbol}/sq ft)
                    </span>
                    <span className="font-semibold text-white">
                      {fmtMoney(estimate.hardConstructionCost)}
                    </span>
                  </div>

                  {includeInteriorFurniture && (
                    <div className="flex items-center justify-between text-slate-300">
                      <span>
                        8. Placed Furniture & Appliances Allowance ({estimate.takeoff.furnitureCount} items)
                      </span>
                      <span className="font-medium text-slate-200">
                        {fmtMoney(estimate.interiorFurnishingCost)}
                      </span>
                    </div>
                  )}

                  {includeDesignPermits && (
                    <div className="flex items-center justify-between text-slate-300">
                      <span>
                        9. Architecture, Structural Drawings & Statutory Sanctions (5.5%)
                      </span>
                      <span className="font-medium text-slate-200">
                        {fmtMoney(estimate.designPermitsCost)}
                      </span>
                    </div>
                  )}

                  {contingencyPercent > 0 && (
                    <div className="flex items-center justify-between text-slate-300">
                      <span>
                        10. Escalation & Site Contingency Reserve ({contingencyPercent}%)
                      </span>
                      <span className="font-medium text-slate-200">
                        {fmtMoney(estimate.contingencyCost)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-sm font-bold text-amber-300">
                    <span>Total Estimated Project Budget</span>
                    <span>{fmtMoney(estimate.grandTotalCost)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Civil Material Takeoff */}
          {activeTab === 'materials' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <MetricTile
                  label="Cement (OPC/PPC 50kg)"
                  value={`${estimate.materialQuantities.cementBags50Kg.toLocaleString()} bags`}
                  sub={`${(estimate.materialQuantities.cementBags50Kg / Math.max(1, estimate.takeoff.builtUpAreaSqFt)).toFixed(2)} bags/sq ft`}
                />
                <MetricTile
                  label="TMT Steel (Fe-500D)"
                  value={`${estimate.materialQuantities.tmtSteelTonnes} tonnes`}
                  sub={`${(estimate.takeoff.tmtSteelKg / Math.max(1, estimate.takeoff.builtUpAreaSqFt)).toFixed(2)} kg/sq ft`}
                />
                <MetricTile
                  label="Sand (River / M-Sand)"
                  value={`${estimate.materialQuantities.sandCuM} m³`}
                  sub={`${Math.round(estimate.materialQuantities.sandCuM * 35.31)} cu ft`}
                />
                <MetricTile
                  label="Coarse Aggregate"
                  value={`${estimate.materialQuantities.aggregateCuM} m³`}
                  sub={`${Math.round(estimate.materialQuantities.aggregateCuM * 35.31)} cu ft`}
                />
                <MetricTile
                  label="Total RCC Volume"
                  value={`${estimate.takeoff.rccVolumeCuM.toFixed(1)} m³`}
                  sub="Footings, columns, slabs & stairs"
                />
                <MetricTile
                  label="Net Wall Masonry"
                  value={`${estimate.materialQuantities.masonryVolCuM} m³`}
                  sub={`Net of ${estimate.takeoff.openingsGlazingSqM.toFixed(1)} m² glazing`}
                />
                <MetricTile
                  label="Plaster & Paint Area"
                  value={`${estimate.materialQuantities.paintPlasterAreaSqM.toLocaleString()} m²`}
                  sub="Walls (2 sides) + ceilings"
                />
                <MetricTile
                  label="Resource Cost Split"
                  value={fmtMoney(estimate.resourceBreakdown.materialsCost)}
                  sub={`Materials (${estimate.resourceBreakdown.materialsPercent}%) • Labour ${fmtMoney(estimate.resourceBreakdown.labourCost)}`}
                />
              </div>

              {/* Active Flooring Materials from 3D Rooms */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="mb-2 text-xs font-semibold text-slate-200">
                  Measured Flooring Area by Active Room Material
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {estimate.takeoff.floorFinishBreakdown.map((item) => {
                    const spec = MATERIAL_CATALOG[item.materialId];
                    return (
                      <div
                        key={item.materialId}
                        className="flex items-center justify-between rounded-lg border border-slate-800/70 bg-slate-900/60 px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 rounded-sm border border-slate-600"
                            style={{ backgroundColor: spec?.color ?? '#94a3b8' }}
                          />
                          <span className="text-slate-200">
                            {spec?.name ?? item.materialId}
                          </span>
                        </div>
                        <span className="text-slate-400">
                          <strong className="text-slate-200">
                            {item.areaSqM.toFixed(1)} m²
                          </strong>{' '}
                          ({item.costFactor.toFixed(2)}× index)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Research Methodology */}
          {activeTab === 'methodology' && (
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-300">
              <div>
                <div className="font-semibold text-sky-300">
                  Primary Benchmark Basis ({estimate.regionName})
                </div>
                <p className="mt-1 leading-relaxed text-slate-300">
                  {estimate.sourceCitation.sourceSummary}
                </p>
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-2.5">
                <div className="font-semibold text-slate-200">
                  Geometric & Civil Engineering Assumptions Applied to Your Design
                </div>
                {estimate.notes.map((n, i) => (
                  <div key={i} className="text-[11px] text-slate-400">
                    • {n}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Required disclaimer */}
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Preliminary Research Benchmark Only:</strong> Quantities are
              measured directly from your 3D schema, and unit rates reflect{' '}
              {estimate.sourceCitation.sourceName}. Final contractor tender pricing depends
              on geotechnical soil report, local municipal taxes/GST, structural rebar
              drawings, and site access.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
      <div className="text-[10px] font-medium text-slate-400">{label}</div>
      <div className="mt-1 text-sm font-bold text-white">{value}</div>
      <div className="mt-0.5 text-[10px] text-slate-400">{sub}</div>
    </div>
  );
}
