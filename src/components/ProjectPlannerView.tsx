import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Loader2,
  Plus,
  ShoppingCart,
} from 'lucide-react';
import {
  CURATED_PROJECTS,
  DISTANCE_METER_IDS,
  PRODUCT_BY_ID,
} from '../data/catalog';
import {
  calculateDistanceMeterBundle,
  formatBdt,
  formatBdtBangla,
} from '../utils/commerce';
import { ResilientImage } from './BrandMark';

interface ProjectPlannerViewProps {
  onAddMultipleToCart: (productIds: number[]) => void;
  onSelectProduct: (productId: number) => void;
  onSaveBomToAccount: (title: string, projectType: string, componentIds: number[], totalBdt: number) => void;
  onExportBomToSheets: (title: string, componentIds: number[]) => void;
}

interface AdvisorResult {
  answer: string;
  thoughtSummary: string;
  recommendedIds: number[];
  model: string;
  thinkingLevel: string;
}

export function ProjectPlannerView({
  onAddMultipleToCart,
  onSelectProduct,
  onSaveBomToAccount,
  onExportBomToSheets,
}: ProjectPlannerViewProps) {
  const [selectedProject, setSelectedProject] = useState<'robot' | 'meter' | 'weather' | 'rfid'>('meter');
  const [robotWithUno, setRobotWithUno] = useState(false);
  const [rfidWithUno, setRfidWithUno] = useState(false);
  const [ownedMeterIds, setOwnedMeterIds] = useState<Set<number>>(new Set());

  const [advisorQuery, setAdvisorQuery] = useState('');
  const [budgetBdt, setBudgetBdt] = useState('2500');
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [advisorResult, setAdvisorResult] = useState<AdvisorResult | null>(null);
  const [showThoughts, setShowThoughts] = useState(false);

  const meterBundle = calculateDistanceMeterBundle(ownedMeterIds);

  const toggleMeterOwned = (id: number) => {
    setOwnedMeterIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleAdvisorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (advisorQuery.trim().length < 5) {
      setAdvisorError('Describe your project goal, sensors, or power requirement (at least 5 characters).');
      return;
    }
    setAdvisorError(null);
    setAdvisorLoading(true);
    try {
      const res = await fetch('/api/ai/project-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: advisorQuery.trim(),
          budgetBdt: budgetBdt ? Number(budgetBdt) : undefined,
          ownedItems: Array.from(ownedMeterIds).map((id) => PRODUCT_BY_ID[id]?.title).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Advisor request failed.');
      }
      setAdvisorResult(data as AdvisorResult);
    } catch (err) {
      setAdvisorError(err instanceof Error ? err.message : 'Unable to reach the build advisor.');
    } finally {
      setAdvisorLoading(false);
    }
  };

  const activeRobotProduct = PRODUCT_BY_ID[robotWithUno ? 49 : 48];
  const activeRfidProduct = PRODUCT_BY_ID[rfidWithUno ? 50 : 47];
  const weatherProduct = PRODUCT_BY_ID[46];

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="space-y-1.5 border-b border-[#D5D7D2] dark:border-[#252932] pb-6">
        <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
          Interactive BOM & Kit Configurator
        </div>
        <h1 className="text-3xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.025em]">
          Project Planner & Engineering Advisor
        </h1>
        <p className="text-sm text-[#5A6068] dark:text-[#9198A4] max-w-2xl">
          Configure ElectroMartBD starter kits, exclude parts already on your bench, or run a compatibility and power-budget check against our 49-part hardware inventory.
        </p>
      </div>

      {/* 4 Curated Projects Matrix */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] items-stretch">
        <div
          className="lg:col-span-4 bg-white dark:bg-[#111317] divide-y divide-[#D5D7D2] dark:divide-[#252932]"
          role="tablist"
          aria-label="Starter projects"
        >
          {CURATED_PROJECTS.map((proj) => {
            const active = selectedProject === proj.id;
            return (
              <button
                key={proj.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedProject(proj.id)}
                className={`w-full text-left p-5 transition-colors ${
                  active
                    ? 'bg-[#101214] dark:bg-[#181B20] text-[#F3F4F6]'
                    : 'bg-white dark:bg-[#111317] text-[#101214] dark:text-[#F3F4F6] hover:bg-[#FAFAF8] dark:hover:bg-[#15181E]'
                }`}
              >
                <div
                  className={`text-xs font-mono ${
                    active ? 'text-[#FF6428]' : 'text-[#5A6068] dark:text-[#9198A4]'
                  }`}
                >
                  {proj.code} · {proj.difficulty}
                </div>
                <div className="text-base font-bold mt-1">{proj.name}</div>
                <p
                  className={`text-xs mt-1 leading-relaxed ${
                    active ? 'text-[#B0B7C3]' : 'text-[#5A6068] dark:text-[#9198A4]'
                  }`}
                >
                  {proj.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Project Configurator Panel */}
        <div className="lg:col-span-8 bg-white dark:bg-[#111317] p-6 sm:p-8 space-y-6">
          {selectedProject === 'meter' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
                    02 · Measurement System
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight mt-1">
                    Digital Distance Meter
                  </h2>
                  <p className="text-sm text-[#5A6068] dark:text-[#9198A4] mt-1">
                    Uncheck any component you already own on your bench. The bundle total updates immediately.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-[#5A6068] dark:text-[#9198A4]">Remaining bundle</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                    {formatBdt(meterBundle.totalBdt)}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
                {DISTANCE_METER_IDS.map((id) => {
                  const item = PRODUCT_BY_ID[id];
                  const isIncluded = !ownedMeterIds.has(id);
                  return (
                    <label
                      key={id}
                      className="flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer hover:bg-[#FAFAF8] dark:hover:bg-[#181B20] transition-colors"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isIncluded}
                          onChange={() => toggleMeterOwned(id)}
                          className="w-4 h-4 accent-[#F2541B]"
                        />
                        <span className="min-w-0">
                          <span
                            className={`block text-sm font-semibold ${
                              isIncluded
                                ? 'text-[#101214] dark:text-[#F3F4F6]'
                                : 'text-[#5A6068] dark:text-[#6B7280] line-through'
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="block text-xs text-[#5A6068] dark:text-[#9198A4] font-mono">
                            {item.sku} · {item.group}
                          </span>
                        </span>
                      </span>
                      <span className="text-sm font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6] shrink-0">
                        {formatBdt(item.p)}
                      </span>
                    </label>
                  );
                })}
              </div>

              <p className="text-xs text-[#5A6068] dark:text-[#9198A4]">
                Based on the five listed ElectroMartBD parts (full kit ৳1,145; excluding Arduino Uno R3 leaves ৳625). Confirm USB cable and 5V power supply separately.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={meterBundle.remainingIds.length === 0}
                  onClick={() => onAddMultipleToCart(meterBundle.remainingIds)}
                  className="h-11 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] transition-colors disabled:bg-[#EAEAE6] dark:disabled:bg-[#181B20] disabled:text-[#5A6068] dark:disabled:text-[#6B7280] disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {meterBundle.remainingIds.length === 0
                      ? 'All 5 parts marked as owned'
                      : `Add ${meterBundle.remainingIds.length} part${meterBundle.remainingIds.length === 1 ? '' : 's'} · ${formatBdt(meterBundle.totalBdt)}`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={meterBundle.remainingIds.length === 0}
                  onClick={() =>
                    onSaveBomToAccount(
                      'Digital Distance Meter BOM',
                      'Measurement',
                      meterBundle.remainingIds,
                      meterBundle.totalBdt
                    )
                  }
                  className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Save BOM</span>
                </button>
                <button
                  type="button"
                  disabled={meterBundle.remainingIds.length === 0}
                  onClick={() => onExportBomToSheets('Digital Distance Meter BOM', meterBundle.remainingIds)}
                  className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                  <span>Export to Sheets</span>
                </button>
              </div>
            </>
          )}

          {selectedProject === 'robot' && (
            <KitConfiguratorPanel
              code="01 · Robotics Platform"
              title="Obstacle-Avoiding Robot"
              product={activeRobotProduct}
              withUno={robotWithUno}
              onToggleUno={setRobotWithUno}
              onAdd={() => onAddMultipleToCart([activeRobotProduct.i])}
              onSave={() =>
                onSaveBomToAccount(
                  activeRobotProduct.title,
                  'Robotics',
                  [activeRobotProduct.i],
                  activeRobotProduct.p
                )
              }
              onExport={() => onExportBomToSheets(activeRobotProduct.title, [activeRobotProduct.i])}
            />
          )}

          {selectedProject === 'rfid' && (
            <KitConfiguratorPanel
              code="04 · Access Control"
              title="RFID Attendance & Door Lock"
              product={activeRfidProduct}
              withUno={rfidWithUno}
              onToggleUno={setRfidWithUno}
              onAdd={() => onAddMultipleToCart([activeRfidProduct.i])}
              onSave={() =>
                onSaveBomToAccount(
                  activeRfidProduct.title,
                  'Access Control',
                  [activeRfidProduct.i],
                  activeRfidProduct.p
                )
              }
              onExport={() => onExportBomToSheets(activeRfidProduct.title, [activeRfidProduct.i])}
            />
          )}

          {selectedProject === 'weather' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 aspect-[4/3] rounded-[2px] overflow-hidden bg-[#EAEAE6] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932]">
                  <ResilientImage
                    src={weatherProduct.image}
                    alt={weatherProduct.n}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-7 space-y-3">
                  <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
                    03 · IoT Environmental Node
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight">
                    {weatherProduct.n}
                  </h2>
                  <div className="text-2xl font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                    {formatBdt(weatherProduct.p)}
                  </div>
                  <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">{weatherProduct.box}</p>
                </div>
              </div>

              {weatherProduct.warning && (
                <div className="rounded-[2px] bg-[#FBF6F3] dark:bg-[#211712] border border-[#E8C5B3] dark:border-[#573321] p-4 flex items-start gap-3 text-xs text-[#101214] dark:text-[#F3F4F6]">
                  <AlertTriangle className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{weatherProduct.warning}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onAddMultipleToCart([weatherProduct.i])}
                  className="h-11 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add kit · {formatBdt(weatherProduct.p)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectProduct(weatherProduct.i)}
                  className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] whitespace-nowrap"
                >
                  Full specifications
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Engineering Architecture & Compatibility Advisor */}
      <section className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-6 sm:p-8 space-y-6">
        <div className="space-y-1 border-b border-[#D5D7D2] dark:border-[#252932] pb-5">
          <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
            Hardware Compatibility & Power Analysis
          </div>
          <h2 className="text-2xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight">
            Custom Build & BOM Advisor
          </h2>
          <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
            Evaluate microcontroller voltage levels, motor power budgets, or capstone component lists against ElectroMartBD’s inventory.
          </p>
        </div>

        <form onSubmit={handleAdvisorSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-3">
              <label htmlFor="advisor-query" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1.5">
                Describe your electronics or robotics project
              </label>
              <textarea
                id="advisor-query"
                rows={3}
                value={advisorQuery}
                onChange={(e) => setAdvisorQuery(e.target.value)}
                placeholder="Example: Design a greenhouse moisture & temperature monitor using ESP32, check 3.3V logic safety with relay and pump power, and build a complete BDT BOM."
                className="w-full px-3.5 py-2.5 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-sm text-[#101214] dark:text-[#F3F4F6] placeholder:text-[#787F8A] dark:placeholder:text-[#6B7280] focus:border-[#101214] dark:focus:border-[#FF6428] focus:outline-none"
              />
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="advisor-budget" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1.5">
                  Target budget (BDT)
                </label>
                <input
                  id="advisor-budget"
                  type="number"
                  min={200}
                  step={50}
                  value={budgetBdt}
                  onChange={(e) => setBudgetBdt(e.target.value)}
                  className="w-full h-10 px-3 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-sm font-mono text-[#101214] dark:text-[#F3F4F6] focus:border-[#101214] dark:focus:border-[#FF6428] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={advisorLoading}
                className="w-full h-11 px-4 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {advisorLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Analyzing build…</span>
                  </>
                ) : (
                  <span>Run compatibility check</span>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              'Compare ESP32 vs Arduino Uno for an automated smart irrigation system under ৳2,000',
              'Check safe power distribution for L298N + 2 DC motors + SG90 servo + HC-SR04',
              'Build an RFID lab attendance logger with OLED display and buzzer under ৳1,800',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAdvisorQuery(preset)}
                className="text-xs text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6] bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932] hover:border-[#101214] dark:hover:border-[#555E6E] rounded-[2px] px-3 py-1.5 text-left transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
        </form>

        {advisorError && (
          <div className="p-4 rounded-[2px] bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900/60 text-sm text-red-800 dark:text-red-300">
            {advisorError}
          </div>
        )}

        {advisorResult && (
          <div className="space-y-5 pt-4 border-t border-[#D5D7D2] dark:border-[#252932]">
            {advisorResult.thoughtSummary && (
              <div className="border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] bg-[#F2F2EF] dark:bg-[#181B20]">
                <button
                  type="button"
                  onClick={() => setShowThoughts((prev) => !prev)}
                  aria-expanded={showThoughts}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#101214] dark:text-[#F3F4F6]"
                >
                  <span>Engineering reasoning summary</span>
                  {showThoughts ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showThoughts && (
                  <div className="px-4 pb-4 text-xs text-[#5A6068] dark:text-[#9198A4] whitespace-pre-wrap leading-relaxed border-t border-[#D5D7D2] dark:border-[#252932] pt-3">
                    {advisorResult.thoughtSummary}
                  </div>
                )}
              </div>
            )}

            <div className="text-[#101214] dark:text-[#E5E7EB] whitespace-pre-wrap leading-relaxed bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-5 text-sm">
              {advisorResult.answer}
            </div>

            {advisorResult.recommendedIds.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
                    Matched ElectroMartBD Catalog Parts ({advisorResult.recommendedIds.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onAddMultipleToCart(
                        advisorResult.recommendedIds.filter((id) => !PRODUCT_BY_ID[id]?.safetyBlocked)
                      )
                    }
                    className="h-9 px-4 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428] whitespace-nowrap"
                  >
                    Add all safe parts to cart
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
                  {advisorResult.recommendedIds.map((id) => {
                    const item = PRODUCT_BY_ID[id];
                    if (!item) return null;
                    return (
                      <div
                        key={id}
                        className="p-3.5 bg-white dark:bg-[#111317] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">{item.sku}</div>
                          <div className="text-sm font-semibold text-[#101214] dark:text-[#F3F4F6] truncate">
                            {item.title}
                          </div>
                          <div className="text-xs font-mono font-bold text-[#C93E0E] dark:text-[#FF6428] mt-0.5 tabular-nums">
                            {formatBdt(item.p)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectProduct(item.i)}
                          className="h-8 px-3 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] shrink-0"
                        >
                          Inspect
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function KitConfiguratorPanel({
  code,
  title,
  product,
  withUno,
  onToggleUno,
  onAdd,
  onSave,
  onExport,
}: {
  code: string;
  title: string;
  product: (typeof PRODUCT_BY_ID)[number];
  withUno: boolean;
  onToggleUno: (value: boolean) => void;
  onAdd: () => void;
  onSave: () => void;
  onExport: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-5 aspect-[4/3] rounded-[2px] overflow-hidden bg-[#EAEAE6] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932]">
          <ResilientImage src={product.image} alt={product.n} className="w-full h-full object-cover" />
        </div>
        <div className="md:col-span-7 space-y-4">
          <div>
            <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">{code}</div>
            <h2 className="text-2xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight mt-1">
              {title}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
            <button
              type="button"
              aria-pressed={!withUno}
              onClick={() => onToggleUno(false)}
              className={`h-10 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                !withUno
                  ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                  : 'bg-white dark:bg-[#111317] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
              }`}
            >
              Without Arduino
            </button>
            <button
              type="button"
              aria-pressed={withUno}
              onClick={() => onToggleUno(true)}
              className={`h-10 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                withUno
                  ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                  : 'bg-white dark:bg-[#111317] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
              }`}
            >
              With Arduino Uno
            </button>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6]">
              {formatBdt(product.p)}
            </span>
            <span className="text-xs text-[#5A6068] dark:text-[#9198A4]" lang="bn">
              {withUno ? 'আরডুইনো উনোসহ' : 'আরডুইনো ছাড়া'} · {formatBdtBangla(product.p)}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-1.5 border-t border-[#D5D7D2] dark:border-[#252932] pt-4">
        <div className="text-xs font-mono font-semibold text-[#5A6068] dark:text-[#9198A4]">
          Included in this configuration
        </div>
        <p className="text-sm text-[#101214] dark:text-[#D5DAE3]">{product.box}</p>
      </div>

      {product.warning && (
        <div className="rounded-[2px] bg-[#FBF6F3] dark:bg-[#211712] border border-[#E8C5B3] dark:border-[#573321] p-4 flex items-start gap-3 text-xs text-[#101214] dark:text-[#F3F4F6]">
          <AlertTriangle className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{product.warning}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onAdd}
          className="h-11 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] inline-flex items-center gap-2 whitespace-nowrap"
        >
          <ShoppingCart className="w-4 h-4" aria-hidden="true" />
          <span>Add this version · {formatBdt(product.p)}</span>
        </button>
        <button
          type="button"
          onClick={onSave}
          className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
          <span>Save BOM</span>
        </button>
        <button
          type="button"
          onClick={onExport}
          className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
          <span>Export to Sheets</span>
        </button>
      </div>
    </div>
  );
}
