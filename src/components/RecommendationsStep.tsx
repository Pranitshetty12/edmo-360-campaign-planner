'use client';

import { useState } from 'react';
import { Check, CheckCircle2, Info, Save } from 'lucide-react';
import { Campaign, CampaignRecommendation, CHANNEL_CATALOG } from '@/lib/types';

interface RecommendationsStepProps {
  campaign: Campaign;
  onUpdateRecommendations: (
    updates: { id: string; selected?: boolean; budget?: number }[]
  ) => Promise<void>;
  onApprovePlan: () => Promise<void>;
  busy: boolean;
}

export function RecommendationsStep({
  campaign,
  onUpdateRecommendations,
  onApprovePlan,
  busy,
}: RecommendationsStepProps) {
  const [localRecs, setLocalRecs] = useState<CampaignRecommendation[]>(campaign.recommendations);
  const [dirty, setDirty] = useState(false);

  const isLaunched = campaign.status === 'launched';

  function toggleChannel(id: string) {
    if (isLaunched) return;
    setLocalRecs((prev) =>
      prev.map((r) => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
    setDirty(true);
  }

  function changeBudget(id: string, value: string) {
    if (isLaunched) return;
    const numeric = Math.max(0, Math.round(Number(value) || 0));
    setLocalRecs((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              budget: numeric,
              estimatedRegistrations: Math.floor(numeric / r.costPerRegistration),
            }
          : r
      )
    );
    setDirty(true);
  }

  const selected = localRecs.filter((r) => r.selected);
  const totalBudget = selected.reduce((sum, r) => sum + r.budget, 0);
  const totalEstRegs = selected.reduce((sum, r) => sum + r.estimatedRegistrations, 0);
  const goal = campaign.brief.registrationGoal;
  const pctOfGoal = goal > 0 ? Math.round((totalEstRegs / goal) * 100) : 0;
  const meetsGoal = totalEstRegs >= goal;

  async function handleSaveChanges() {
    await onUpdateRecommendations(
      localRecs.map((r) => ({ id: r.id, selected: r.selected, budget: r.budget }))
    );
    setDirty(false);
  }

  async function handleApprove() {
    if (dirty) {
      await handleSaveChanges();
    }
    await onApprovePlan();
  }

  return (
    <div className="space-y-5">
      {/* Goal summary strip */}
      <div className="bg-white border border-[#E2E7EE] rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#13294B]">
              Channel Recommendations
            </h2>
            <p className="text-sm text-[#475569] mt-0.5">
              Select channels and adjust budgets for <span className="font-medium text-[#13294B]">{campaign.brief.title}</span>. Estimated registrations = budget ÷ channel CPR.
            </p>
          </div>
          <div className="flex items-center gap-6 shrink-0">
            <div>
              <div className="text-xs text-[#64748B]">Selected budget</div>
              <div className="font-mono text-lg font-semibold text-[#13294B]">
                ${totalBudget.toLocaleString()}
              </div>
              <div className="text-xs text-[#64748B]">
                Brief paid target: ${campaign.brief.paidBudget.toLocaleString()}
              </div>
            </div>
            <div className="h-10 w-px bg-[#E2E7EE]" />
            <div>
              <div className="text-xs text-[#64748B]">Projected vs. goal</div>
              <div
                className={`font-mono text-lg font-semibold ${
                  meetsGoal ? 'text-[#0F766E]' : 'text-[#B45309]'
                }`}
              >
                {totalEstRegs} / {goal} regs
              </div>
              <div className="text-xs text-[#64748B]">{pctOfGoal}% of registration goal</div>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="h-2 w-full rounded-full bg-[#E2E7EE] overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                meetsGoal ? 'bg-[#0F766E]' : 'bg-[#1D4ED8]'
              }`}
              style={{ width: `${Math.min(100, pctOfGoal)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Recommendations table/cards */}
      <div className="bg-white border border-[#E2E7EE] rounded-lg divide-y divide-[#E2E7EE]">
        {localRecs.map((rec) => {
          const meta = CHANNEL_CATALOG[rec.channel];
          return (
            <div
              key={rec.id}
              className={`p-5 flex flex-col lg:flex-row lg:items-center gap-4 transition-colors ${
                rec.selected ? 'bg-white' : 'bg-[#F8FAFC] opacity-75'
              }`}
            >
              <div className="flex items-start gap-3.5 flex-1">
                <button
                  type="button"
                  disabled={isLaunched}
                  onClick={() => toggleChannel(rec.id)}
                  aria-label={`Select ${meta.label}`}
                  className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                    rec.selected
                      ? 'bg-[#13294B] border-[#13294B] text-white'
                      : 'bg-white border-[#CBD5E1] text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#13294B]">{meta.label}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-[#F1F5F9] text-[#475569]">
                      {meta.paid ? 'Paid channel' : 'Owned / organic'}
                    </span>
                    <span className="font-mono text-xs text-[#64748B]">
                      CPR: ${rec.costPerRegistration}
                    </span>
                  </div>
                  <p className="text-sm text-[#334155]">
                    <span className="font-medium text-[#13294B]">Audience:</span> {rec.audience}
                  </p>
                  <p className="text-xs text-[#64748B] flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#94A3B8]" />
                    <span>{rec.reason}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 lg:w-72 shrink-0 justify-between lg:justify-end">
                <div>
                  <label
                    htmlFor={`budget-${rec.id}`}
                    className="block text-xs text-[#64748B] mb-1"
                  >
                    Budget (USD)
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B]">
                      $
                    </span>
                    <input
                      id={`budget-${rec.id}`}
                      type="number"
                      min={0}
                      step={50}
                      disabled={isLaunched}
                      value={rec.budget}
                      onChange={(e) => changeBudget(rec.id, e.target.value)}
                      className="w-28 rounded border border-[#CBD5E1] pl-6 pr-2 py-1.5 text-sm font-mono text-[#13294B] bg-white focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
                <div className="text-right min-w-[84px]">
                  <div className="text-xs text-[#64748B]">Est. regs</div>
                  <div className="font-mono text-base font-semibold text-[#13294B]">
                    {rec.estimatedRegistrations}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Action footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E2E7EE] rounded-lg px-5 py-4">
        <div className="text-sm text-[#475569]">
          {selected.length} of {localRecs.length} channels selected.
          {campaign.planApprovedAt && (
            <span className="ml-2 text-[#0F766E] font-medium">
              Plan approved — drafts generated.
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {dirty && !isLaunched && (
            <button
              type="button"
              onClick={handleSaveChanges}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#13294B] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save changes
            </button>
          )}
          <button
            type="button"
            onClick={handleApprove}
            disabled={busy || selected.length === 0 || isLaunched}
            className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {busy
              ? 'Generating drafts...'
              : campaign.status === 'drafts'
                ? 'Re-approve plan & refresh drafts'
                : 'Approve plan & generate drafts'}
          </button>
        </div>
      </div>
    </div>
  );
}
