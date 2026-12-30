'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Rocket,
  ShieldCheck,
} from 'lucide-react';
import { Campaign, CHANNEL_CATALOG } from '@/lib/types';

interface LaunchStepProps {
  campaign: Campaign;
  onLaunch: () => Promise<void>;
  busy: boolean;
}

export function LaunchStep({ campaign, onLaunch, busy }: LaunchStepProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const assetChecklist = [
    ...campaign.drafts.ads.map((ad) => ({
      id: ad.id,
      label: `${CHANNEL_CATALOG[ad.channel].label} Ad Copy`,
      approved: ad.status === 'approved',
      approvedBy: ad.approvedBy,
    })),
    ...(campaign.drafts.landingPage
      ? [
          {
            id: campaign.drafts.landingPage.id,
            label: 'Event Landing Page',
            approved: campaign.drafts.landingPage.status === 'approved',
            approvedBy: campaign.drafts.landingPage.approvedBy,
          },
        ]
      : []),
    ...(campaign.drafts.registrationForm
      ? [
          {
            id: campaign.drafts.registrationForm.id,
            label: 'Registration Form',
            approved: campaign.drafts.registrationForm.status === 'approved',
            approvedBy: campaign.drafts.registrationForm.approvedBy,
          },
        ]
      : []),
  ];

  const allApproved =
    assetChecklist.length > 0 && assetChecklist.every((item) => item.approved);

  async function handleConfirmLaunch() {
    setError(null);
    try {
      await onLaunch();
      setConfirmOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch campaign.');
    }
  }

  if (campaign.status === 'launched' && campaign.launch) {
    return (
      <div className="space-y-5">
        <div className="bg-white border border-[#A7F3D0] rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#ECFDF5] text-[#0F766E] flex items-center justify-center shrink-0">
                <Rocket className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#13294B]">
                  Campaign Launched (Simulated)
                </h2>
                <p className="text-sm text-[#475569] mt-0.5">
                  Launched by <span className="font-mono text-[#13294B]">{campaign.launch.launchedBy}</span> on{' '}
                  {new Date(campaign.launch.launchedAt).toLocaleString()}.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-6 shrink-0">
              <div>
                <div className="text-xs text-[#64748B]">Committed budget</div>
                <div className="font-mono text-lg font-semibold text-[#13294B]">
                  ${campaign.launch.totalBudget.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Projected registrations</div>
                <div className="font-mono text-lg font-semibold text-[#0F766E]">
                  {campaign.launch.projectedRegistrations}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E2E7EE] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E7EE]">
            <h3 className="font-medium text-[#13294B]">
              What went live ({campaign.launch.items.length} assets)
            </h3>
          </div>
          <div className="divide-y divide-[#E2E7EE]">
            {campaign.launch.items.map((item) => (
              <div
                key={item.liveId}
                className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#0F766E]" />
                    <span className="font-medium text-[#13294B]">{item.label}</span>
                    <span className="font-mono text-xs text-[#64748B]">{item.liveId}</span>
                  </div>
                  <div className="font-mono text-xs text-[#1D4ED8] flex items-center gap-1">
                    <span>{item.destinationUrl}</span>
                    <ExternalLink className="w-3 h-3" />
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono text-[#475569]">
                  {item.budget !== undefined && (
                    <span>Budget: ${item.budget.toLocaleString()}</span>
                  )}
                  {item.estimatedRegistrations !== undefined && (
                    <span>Est: {item.estimatedRegistrations} regs</span>
                  )}
                  <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#0F766E] font-sans font-medium">
                    Live
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E7EE] rounded-lg p-6 space-y-5">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[#13294B]">
            Launch Readiness &amp; Confirmation
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            Every ad copy draft, the landing page, and the registration form must pass server checks and be approved before launch is unlocked.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded border border-[#FECACA] bg-[#FEF2F2] text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="border border-[#E2E7EE] rounded-md divide-y divide-[#E2E7EE]">
          {assetChecklist.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex items-center justify-between text-sm"
            >
              <div className="flex items-center gap-2.5">
                {item.approved ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-[#B45309]" />
                )}
                <span className="text-[#13294B]">{item.label}</span>
              </div>
              <span
                className={`text-xs font-medium ${
                  item.approved ? 'text-[#0F766E]' : 'text-[#B45309]'
                }`}
              >
                {item.approved ? `Approved by ${item.approvedBy}` : 'Pending approval'}
              </span>
            </div>
          ))}
        </div>

        {!confirmOpen ? (
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[#64748B]">
              {allApproved
                ? 'All assets approved. Ready for final launch confirmation.'
                : 'Approve all remaining assets in Step 3 to enable launch.'}
            </span>
            <button
              type="button"
              disabled={!allApproved || busy}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-md bg-[#13294B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A63] disabled:opacity-40 cursor-pointer"
            >
              <Rocket className="w-4 h-4" />
              Review &amp; confirm launch
            </button>
          </div>
        ) : (
          <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#1D4ED8] mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-[#13294B]">
                  Final launch confirmation
                </h3>
                <p className="text-xs text-[#334155] mt-1">
                  You are about to launch {assetChecklist.length} approved assets for{' '}
                  <strong>{campaign.brief.title}</strong> (Connected University). This launch is simulated and recorded in the immutable audit log.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="text-xs px-3 py-2 rounded border border-[#CBD5E1] bg-white text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmLaunch}
                className="inline-flex items-center gap-1.5 text-xs px-4 py-2 rounded bg-[#0F766E] text-white font-medium hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                {busy ? 'Launching...' : 'Confirm & launch campaigns'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
