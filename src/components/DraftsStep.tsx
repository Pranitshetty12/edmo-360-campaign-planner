'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileText,
  Globe,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { checkAdCopy, checkLandingPage, checkRegistrationForm } from '@/lib/checks';
import {
  AdCopyAsset,
  Campaign,
  CHANNEL_CATALOG,
  CheckViolation,
  LandingPageAsset,
  RegistrationFormAsset,
  RegistrationFormField,
} from '@/lib/types';

interface DraftsStepProps {
  campaign: Campaign;
  onEditAsset: (assetId: string, payload: Record<string, unknown>) => Promise<void>;
  onRegenerateAsset: (assetId: string) => Promise<void>;
  onApproveAsset: (
    assetId: string
  ) => Promise<{ ok: boolean; violations?: CheckViolation[]; message?: string }>;
  onGoToLaunch: () => void;
  busyAssetId: string | null;
}

export function DraftsStep({
  campaign,
  onEditAsset,
  onRegenerateAsset,
  onApproveAsset,
  onGoToLaunch,
  busyAssetId,
}: DraftsStepProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, CheckViolation[]>>({});

  // Ad edit state
  const [adDraft, setAdDraft] = useState<{ headline: string; body: string; cta: string }>({
    headline: '',
    body: '',
    cta: '',
  });

  // Landing page edit state
  const [lpDraft, setLpDraft] = useState<{
    heroHeadline: string;
    heroSubheadline: string;
    bodyCopy: string;
    ctaText: string;
    highlightsText: string;
  }>({
    heroHeadline: '',
    heroSubheadline: '',
    bodyCopy: '',
    ctaText: '',
    highlightsText: '',
  });

  // Form edit state
  const [formDraft, setFormDraft] = useState<{
    formTitle: string;
    introText: string;
    submitLabel: string;
    fields: RegistrationFormField[];
  }>({
    formTitle: '',
    introText: '',
    submitLabel: '',
    fields: [],
  });

  const isLaunched = campaign.status === 'launched';
  const totalAssets =
    campaign.drafts.ads.length +
    (campaign.drafts.landingPage ? 1 : 0) +
    (campaign.drafts.registrationForm ? 1 : 0);
  const approvedAssets =
    campaign.drafts.ads.filter((a) => a.status === 'approved').length +
    (campaign.drafts.landingPage?.status === 'approved' ? 1 : 0) +
    (campaign.drafts.registrationForm?.status === 'approved' ? 1 : 0);
  const allApproved = totalAssets > 0 && approvedAssets === totalAssets;

  function startEditAd(ad: AdCopyAsset) {
    setEditingId(ad.id);
    setAdDraft({ headline: ad.headline, body: ad.body, cta: ad.cta });
  }

  function startEditLp(lp: LandingPageAsset) {
    setEditingId(lp.id);
    setLpDraft({
      heroHeadline: lp.heroHeadline,
      heroSubheadline: lp.heroSubheadline,
      bodyCopy: lp.bodyCopy,
      ctaText: lp.ctaText,
      highlightsText: lp.highlights.join('\n'),
    });
  }

  function startEditForm(form: RegistrationFormAsset) {
    setEditingId(form.id);
    setFormDraft({
      formTitle: form.formTitle,
      introText: form.introText,
      submitLabel: form.submitLabel,
      fields: form.fields.map((f) => ({ ...f })),
    });
  }

  async function saveAd(assetId: string) {
    await onEditAsset(assetId, adDraft);
    setEditingId(null);
    setServerErrors((prev) => {
      const next = { ...prev };
      delete next[assetId];
      return next;
    });
  }

  async function saveLp(assetId: string) {
    await onEditAsset(assetId, {
      heroHeadline: lpDraft.heroHeadline,
      heroSubheadline: lpDraft.heroSubheadline,
      bodyCopy: lpDraft.bodyCopy,
      ctaText: lpDraft.ctaText,
      highlights: lpDraft.highlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    });
    setEditingId(null);
    setServerErrors((prev) => {
      const next = { ...prev };
      delete next[assetId];
      return next;
    });
  }

  async function saveForm(assetId: string) {
    await onEditAsset(assetId, formDraft);
    setEditingId(null);
    setServerErrors((prev) => {
      const next = { ...prev };
      delete next[assetId];
      return next;
    });
  }

  async function handleRegenerate(assetId: string) {
    await onRegenerateAsset(assetId);
    setServerErrors((prev) => {
      const next = { ...prev };
      delete next[assetId];
      return next;
    });
  }

  async function handleApprove(assetId: string) {
    const res = await onApproveAsset(assetId);
    if (!res.ok) {
      setServerErrors((prev) => ({
        ...prev,
        [assetId]: res.violations ?? [
          {
            code: 'OUTCOME_PROMISE',
            field: 'asset',
            message: res.message || 'Approval blocked by server compliance checks.',
          },
        ],
      }));
    } else {
      setServerErrors((prev) => {
        const next = { ...prev };
        delete next[assetId];
        return next;
      });
    }
  }

  const lp = campaign.drafts.landingPage;
  const form = campaign.drafts.registrationForm;

  return (
    <div className="space-y-6">
      {/* Header & progress */}
      <div className="bg-white border border-[#E2E7EE] rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[#13294B]">
            Drafts &amp; Compliance Checks
          </h2>
          <p className="text-sm text-[#475569] mt-0.5">
            Review, edit, regenerate, and approve every asset. Server checks block approval on character limits, admission/outcome promises, or missing email consent.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="text-xs text-[#64748B]">Assets approved</div>
            <div className="font-mono text-lg font-semibold text-[#13294B]">
              {approvedAssets} / {totalAssets}
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToLaunch}
            disabled={!allApproved}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#115E59] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Proceed to launch
          </button>
        </div>
      </div>

      {/* Ad Copy section */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#13294B]">
          <Megaphone className="w-4 h-4 text-[#1D4ED8]" />
          <span>Channel Ad Copy ({campaign.drafts.ads.length})</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {campaign.drafts.ads.map((ad) => {
            const meta = CHANNEL_CATALOG[ad.channel];
            const isEditing = editingId === ad.id;
            const liveCheck = checkAdCopy(
              isEditing ? { ...ad, ...adDraft } : ad
            );
            const violations = serverErrors[ad.id] ?? liveCheck.violations;
            const isBusy = busyAssetId === ad.id;

            return (
              <div
                key={ad.id}
                className="bg-white border border-[#E2E7EE] rounded-lg flex flex-col justify-between"
              >
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#13294B]">{meta.label}</span>
                    </div>
                    <StatusPill status={ad.status} passed={liveCheck.passed} />
                  </div>

                  {isEditing ? (
                    <div className="space-y-3 pt-1">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <label className="font-medium text-[#334155]">
                            {meta.headlineLabel}
                          </label>
                          <span
                            className={`font-mono ${
                              adDraft.headline.length > meta.headlineLimit
                                ? 'text-[#B91C1C] font-semibold'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {adDraft.headline.length}/{meta.headlineLimit}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={adDraft.headline}
                          onChange={(e) =>
                            setAdDraft({ ...adDraft, headline: e.target.value })
                          }
                          className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <label className="font-medium text-[#334155]">
                            {meta.bodyLabel}
                          </label>
                          <span
                            className={`font-mono ${
                              adDraft.body.length > meta.bodyLimit
                                ? 'text-[#B91C1C] font-semibold'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {adDraft.body.length}/{meta.bodyLimit}
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={adDraft.body}
                          onChange={(e) => setAdDraft({ ...adDraft, body: e.target.value })}
                          className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#334155] mb-1">
                          Call to action
                        </label>
                        <input
                          type="text"
                          value={adDraft.cta}
                          onChange={(e) => setAdDraft({ ...adDraft, cta: e.target.value })}
                          className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5 text-sm">
                      <div className="rounded bg-[#F8FAFC] border border-[#E2E7EE] p-3.5 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="font-semibold text-[#13294B]">{ad.headline}</div>
                          <span
                            className={`font-mono text-xs shrink-0 ${
                              ad.headline.length > meta.headlineLimit
                                ? 'text-[#B91C1C] font-semibold'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {ad.headline.length}/{meta.headlineLimit}
                          </span>
                        </div>
                        <p className="text-[#334155] whitespace-pre-line">{ad.body}</p>
                        <div className="flex items-center justify-between pt-1.5 text-xs">
                          <span className="inline-block px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] font-medium">
                            CTA: {ad.cta}
                          </span>
                          <span
                            className={`font-mono ${
                              ad.body.length > meta.bodyLimit
                                ? 'text-[#B91C1C] font-semibold'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {ad.body.length}/{meta.bodyLimit}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {violations.length > 0 && <ViolationBanner violations={violations} />}
                </div>

                {/* Card Footer */}
                <div className="px-5 py-3 border-t border-[#E2E7EE] bg-[#FAFBFD] flex items-center justify-between gap-2 rounded-b-lg">
                  {isEditing ? (
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-xs px-3 py-1.5 rounded border border-[#CBD5E1] text-[#475569] hover:bg-white cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => saveAd(ad.id)}
                        className="text-xs px-3 py-1.5 rounded bg-[#13294B] text-white font-medium hover:bg-[#1E3A63] cursor-pointer"
                      >
                        Save draft
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isLaunched || isBusy}
                          onClick={() => startEditAd(ad)}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#13294B] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isLaunched || isBusy}
                          onClick={() => handleRegenerate(ad.id)}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#13294B] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                          Regenerate
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={isLaunched || isBusy || ad.status === 'approved'}
                        onClick={() => handleApprove(ad.id)}
                        className={`inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                          ad.status === 'approved'
                            ? 'bg-[#ECFDF5] text-[#0F766E] border border-[#A7F3D0] cursor-default'
                            : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {ad.status === 'approved' ? 'Approved' : 'Approve'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Landing Page & Registration Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Landing Page */}
        {lp && (
          <section className="bg-white border border-[#E2E7EE] rounded-lg flex flex-col justify-between">
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-[#13294B]">
                  <Globe className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Event Landing Page</span>
                </div>
                <StatusPill
                  status={lp.status}
                  passed={
                    checkLandingPage(
                      editingId === lp.id
                        ? {
                            ...lp,
                            heroHeadline: lpDraft.heroHeadline,
                            heroSubheadline: lpDraft.heroSubheadline,
                            bodyCopy: lpDraft.bodyCopy,
                            ctaText: lpDraft.ctaText,
                            highlights: lpDraft.highlightsText.split('\n'),
                          }
                        : lp
                    ).passed
                  }
                />
              </div>

              {editingId === lp.id ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Hero headline
                    </label>
                    <input
                      type="text"
                      value={lpDraft.heroHeadline}
                      onChange={(e) =>
                        setLpDraft({ ...lpDraft, heroHeadline: e.target.value })
                      }
                      className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Subheadline
                    </label>
                    <input
                      type="text"
                      value={lpDraft.heroSubheadline}
                      onChange={(e) =>
                        setLpDraft({ ...lpDraft, heroSubheadline: e.target.value })
                      }
                      className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Body copy
                    </label>
                    <textarea
                      rows={4}
                      value={lpDraft.bodyCopy}
                      onChange={(e) => setLpDraft({ ...lpDraft, bodyCopy: e.target.value })}
                      className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Session highlights (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={lpDraft.highlightsText}
                      onChange={(e) =>
                        setLpDraft({ ...lpDraft, highlightsText: e.target.value })
                      }
                      className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded bg-[#F8FAFC] border border-[#E2E7EE] p-4 space-y-2.5 text-sm">
                  <div className="font-mono text-xs text-[#64748B]">
                    https://connected.example.edu/events/{lp.slug}
                  </div>
                  <h3 className="font-serif text-xl font-medium text-[#13294B]">
                    {lp.heroHeadline}
                  </h3>
                  <p className="text-[#475569] font-medium">{lp.heroSubheadline}</p>
                  <p className="text-[#334155] leading-relaxed">{lp.bodyCopy}</p>
                  <ul className="list-disc pl-5 text-xs text-[#475569] space-y-1">
                    {lp.highlights.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(serverErrors[lp.id] ?? checkLandingPage(lp).violations).length > 0 && (
                <ViolationBanner
                  violations={serverErrors[lp.id] ?? checkLandingPage(lp).violations}
                />
              )}
            </div>

            <div className="px-5 py-3 border-t border-[#E2E7EE] bg-[#FAFBFD] flex items-center justify-between gap-2 rounded-b-lg">
              {editingId === lp.id ? (
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="text-xs px-3 py-1.5 rounded border border-[#CBD5E1] text-[#475569] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAssetId === lp.id}
                    onClick={() => saveLp(lp.id)}
                    className="text-xs px-3 py-1.5 rounded bg-[#13294B] text-white font-medium cursor-pointer"
                  >
                    Save draft
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isLaunched || busyAssetId === lp.id}
                      onClick={() => startEditLp(lp)}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#13294B] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isLaunched || busyAssetId === lp.id}
                      onClick={() => handleRegenerate(lp.id)}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#13294B] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${busyAssetId === lp.id ? 'animate-spin' : ''}`}
                      />
                      Regenerate
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isLaunched || busyAssetId === lp.id || lp.status === 'approved'}
                    onClick={() => handleApprove(lp.id)}
                    className={`inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded font-medium cursor-pointer ${
                      lp.status === 'approved'
                        ? 'bg-[#ECFDF5] text-[#0F766E] border border-[#A7F3D0] cursor-default'
                        : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {lp.status === 'approved' ? 'Approved' : 'Approve'}
                  </button>
                </>
              )}
            </div>
          </section>
        )}

        {/* Registration Form */}
        {form && (
          <section className="bg-white border border-[#E2E7EE] rounded-lg flex flex-col justify-between">
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-[#13294B]">
                  <FileText className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Registration Form</span>
                </div>
                <StatusPill
                  status={form.status}
                  passed={
                    checkRegistrationForm(
                      editingId === form.id ? { ...form, ...formDraft } : form
                    ).passed
                  }
                />
              </div>

              {editingId === form.id ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Form title
                    </label>
                    <input
                      type="text"
                      value={formDraft.formTitle}
                      onChange={(e) =>
                        setFormDraft({ ...formDraft, formTitle: e.target.value })
                      }
                      className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Intro text
                    </label>
                    <textarea
                      rows={2}
                      value={formDraft.introText}
                      onChange={(e) =>
                        setFormDraft({ ...formDraft, introText: e.target.value })
                      }
                      className="w-full rounded border border-[#CBD5E1] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-[#334155] mb-1.5">
                      Form fields (toggle to include/exclude)
                    </div>
                    <div className="space-y-1.5">
                      {formDraft.fields.map((field, idx) => (
                        <label
                          key={field.id}
                          className="flex items-start gap-2.5 p-2 rounded border border-[#E2E7EE] bg-[#F8FAFC] text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={field.included}
                            onChange={(e) => {
                              const nextFields = formDraft.fields.map((f, i) =>
                                i === idx ? { ...f, included: e.target.checked } : f
                              );
                              setFormDraft({ ...formDraft, fields: nextFields });
                            }}
                            className="mt-0.5"
                          />
                          <span className="text-[#13294B]">
                            <span className="font-medium">{field.label}</span>
                            <span className="ml-1.5 font-mono text-[#64748B]">
                              ({field.type})
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded bg-[#F8FAFC] border border-[#E2E7EE] p-4 space-y-3 text-sm">
                  <div>
                    <h3 className="font-medium text-[#13294B]">{form.formTitle}</h3>
                    <p className="text-xs text-[#475569] mt-0.5">{form.introText}</p>
                  </div>
                  <div className="space-y-1.5">
                    {form.fields.map((field) => (
                      <div
                        key={field.id}
                        className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded border ${
                          field.included
                            ? 'bg-white border-[#E2E7EE] text-[#13294B]'
                            : 'bg-[#F1F5F9] border-dashed border-[#CBD5E1] text-[#94A3B8] line-through'
                        }`}
                      >
                        <span>{field.label}</span>
                        <span className="font-mono text-[11px] shrink-0 ml-2">
                          {field.included ? (field.required ? 'required' : 'optional') : 'removed'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(serverErrors[form.id] ?? checkRegistrationForm(form).violations).length > 0 && (
                <ViolationBanner
                  violations={serverErrors[form.id] ?? checkRegistrationForm(form).violations}
                />
              )}
            </div>

            <div className="px-5 py-3 border-t border-[#E2E7EE] bg-[#FAFBFD] flex items-center justify-between gap-2 rounded-b-lg">
              {editingId === form.id ? (
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="text-xs px-3 py-1.5 rounded border border-[#CBD5E1] text-[#475569] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAssetId === form.id}
                    onClick={() => saveForm(form.id)}
                    className="text-xs px-3 py-1.5 rounded bg-[#13294B] text-white font-medium cursor-pointer"
                  >
                    Save draft
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isLaunched || busyAssetId === form.id}
                      onClick={() => startEditForm(form)}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#13294B] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isLaunched || busyAssetId === form.id}
                      onClick={() => handleRegenerate(form.id)}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#13294B] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${busyAssetId === form.id ? 'animate-spin' : ''}`}
                      />
                      Regenerate
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isLaunched || busyAssetId === form.id || form.status === 'approved'}
                    onClick={() => handleApprove(form.id)}
                    className={`inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded font-medium cursor-pointer ${
                      form.status === 'approved'
                        ? 'bg-[#ECFDF5] text-[#0F766E] border border-[#A7F3D0] cursor-default'
                        : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {form.status === 'approved' ? 'Approved' : 'Approve'}
                  </button>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function StatusPill({ status, passed }: { status: 'draft' | 'approved'; passed: boolean }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#0F766E] border border-[#A7F3D0]">
        <ShieldCheck className="w-3.5 h-3.5" />
        Approved
      </span>
    );
  }
  if (!passed) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
        <ShieldAlert className="w-3.5 h-3.5" />
        Check failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]">
      Draft · Ready
    </span>
  );
}

function ViolationBanner({ violations }: { violations: CheckViolation[] }) {
  return (
    <div className="rounded border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C] space-y-1">
      <div className="font-semibold flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Approval blocked by compliance check
      </div>
      <ul className="list-disc pl-4 space-y-0.5">
        {violations.map((v, idx) => (
          <li key={idx}>{v.message}</li>
        ))}
      </ul>
    </div>
  );
}
