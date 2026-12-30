import crypto from 'node:crypto';
import { checkAdCopy, checkLandingPage, checkRegistrationForm } from './checks';
import { getTextGenerator } from './generator';
import { appendAuditLog, getCampaignById, saveCampaign } from './storage';
import {
  AdCopyAsset,
  Campaign,
  CHANNEL_CATALOG,
  CheckResult,
  DemoUser,
  EventBrief,
  LandingPageAsset,
  LiveDeploymentItem,
  RegistrationFormAsset,
} from './types';

export class WorkflowError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function createCampaignFromBrief(
  brief: EventBrief,
  user: DemoUser
): Promise<Campaign> {
  const generator = getTextGenerator();
  const generatedRecs = await generator.generateRecommendations(brief);
  const now = new Date().toISOString();

  const campaign: Campaign = {
    id: `cmp_${crypto.randomBytes(5).toString('hex')}`,
    institution: 'Connected University',
    status: 'recommendations',
    generatorProvider: generator.providerName,
    createdAt: now,
    updatedAt: now,
    createdBy: user.email,
    brief,
    recommendations: generatedRecs.map((rec, index) => ({
      ...rec,
      id: `rec_${rec.channel}_${index + 1}`,
      selected: index < 4, // Default-select top 4 options; user can toggle any of the 6
    })),
    drafts: {
      ads: [],
      landingPage: null,
      registrationForm: null,
    },
    launch: null,
  };

  saveCampaign(campaign);
  appendAuditLog({
    user,
    action: 'campaign.created',
    campaignId: campaign.id,
    target: campaign.brief.title,
    details: `Created brief for ${brief.program} (${brief.eventType}) with $${brief.paidBudget.toLocaleString()} paid budget and ${brief.registrationGoal} registration goal.`,
  });

  return campaign;
}

export function updateRecommendations(
  campaignId: string,
  updates: { id: string; selected?: boolean; budget?: number }[],
  user: DemoUser
): Campaign {
  const campaign = getCampaignById(campaignId);
  if (!campaign) {
    throw new WorkflowError(404, 'NOT_FOUND', 'Campaign not found.');
  }
  if (campaign.status === 'launched') {
    throw new WorkflowError(
      409,
      'ALREADY_LAUNCHED',
      'Cannot modify recommendations after campaign launch.'
    );
  }

  const updateMap = new Map(updates.map((u) => [u.id, u]));
  campaign.recommendations = campaign.recommendations.map((rec) => {
    const patch = updateMap.get(rec.id);
    if (!patch) return rec;
    const budget =
      patch.budget !== undefined ? Math.max(0, Math.round(Number(patch.budget))) : rec.budget;
    const selected = patch.selected !== undefined ? Boolean(patch.selected) : rec.selected;
    return {
      ...rec,
      selected,
      budget,
      estimatedRegistrations: Math.floor(budget / rec.costPerRegistration),
    };
  });

  campaign.updatedAt = new Date().toISOString();
  saveCampaign(campaign);

  const selectedCount = campaign.recommendations.filter((r) => r.selected).length;
  const totalBudget = campaign.recommendations
    .filter((r) => r.selected)
    .reduce((sum, r) => sum + r.budget, 0);

  appendAuditLog({
    user,
    action: 'recommendations.updated',
    campaignId: campaign.id,
    target: 'Channel Plan',
    details: `Updated channel mix: ${selectedCount} selected channels, $${totalBudget.toLocaleString()} allocated.`,
  });

  return campaign;
}

export async function approvePlanAndGenerateDrafts(
  campaignId: string,
  user: DemoUser
): Promise<Campaign> {
  const campaign = getCampaignById(campaignId);
  if (!campaign) {
    throw new WorkflowError(404, 'NOT_FOUND', 'Campaign not found.');
  }
  if (campaign.status === 'launched') {
    throw new WorkflowError(409, 'ALREADY_LAUNCHED', 'Campaign has already been launched.');
  }

  const selected = campaign.recommendations.filter((r) => r.selected);
  if (selected.length === 0) {
    throw new WorkflowError(
      422,
      'NO_CHANNELS_SELECTED',
      'Select at least one campaign option before approving the plan.'
    );
  }

  const generator = getTextGenerator();
  const now = new Date().toISOString();

  const ads: AdCopyAsset[] = await Promise.all(
    selected.map(async (rec) => {
      const copy = await generator.generateAdCopy(campaign.brief, rec.channel, 0);
      return {
        id: `ad_${rec.channel}`,
        kind: 'ad_copy',
        channel: rec.channel,
        headline: copy.headline,
        body: copy.body,
        cta: copy.cta,
        status: 'draft',
        updatedAt: now,
      };
    })
  );

  const lpDraft = await generator.generateLandingPage(campaign.brief, 0);
  const landingPage: LandingPageAsset = {
    id: 'lp_main',
    kind: 'landing_page',
    ...lpDraft,
    status: 'draft',
    updatedAt: now,
  };

  const formDraft = await generator.generateRegistrationForm(campaign.brief, 0);
  const registrationForm: RegistrationFormAsset = {
    id: 'form_main',
    kind: 'registration_form',
    ...formDraft,
    status: 'draft',
    updatedAt: now,
  };

  campaign.status = 'drafts';
  campaign.planApprovedAt = now;
  campaign.planApprovedBy = user.email;
  campaign.updatedAt = now;
  campaign.generatorProvider = generator.providerName;
  campaign.drafts = {
    ads,
    landingPage,
    registrationForm,
  };

  saveCampaign(campaign);
  appendAuditLog({
    user,
    action: 'plan.approved',
    campaignId: campaign.id,
    target: 'Channel Plan',
    details: `Approved ${selected.length} channel(s): ${selected.map((s) => CHANNEL_CATALOG[s.channel].shortLabel).join(', ')}. Generated ${ads.length} ad drafts, 1 landing page, and 1 registration form.`,
  });

  return campaign;
}

export function editAsset(
  campaignId: string,
  assetId: string,
  payload: Record<string, unknown>,
  user: DemoUser
): Campaign {
  const campaign = getCampaignById(campaignId);
  if (!campaign) {
    throw new WorkflowError(404, 'NOT_FOUND', 'Campaign not found.');
  }
  if (campaign.status === 'launched') {
    throw new WorkflowError(409, 'ALREADY_LAUNCHED', 'Cannot edit assets after launch.');
  }

  const now = new Date().toISOString();
  let targetLabel = assetId;

  const ad = campaign.drafts.ads.find((a) => a.id === assetId);
  if (ad) {
    if (typeof payload.headline === 'string') ad.headline = payload.headline;
    if (typeof payload.body === 'string') ad.body = payload.body;
    if (typeof payload.cta === 'string') ad.cta = payload.cta;
    // Editing resets approval so compliance checks must pass again
    ad.status = 'draft';
    ad.approvedAt = undefined;
    ad.approvedBy = undefined;
    ad.updatedAt = now;
    targetLabel = `${CHANNEL_CATALOG[ad.channel].label} Ad Copy`;
  } else if (campaign.drafts.landingPage?.id === assetId) {
    const lp = campaign.drafts.landingPage;
    if (typeof payload.heroHeadline === 'string') lp.heroHeadline = payload.heroHeadline;
    if (typeof payload.heroSubheadline === 'string') lp.heroSubheadline = payload.heroSubheadline;
    if (typeof payload.bodyCopy === 'string') lp.bodyCopy = payload.bodyCopy;
    if (typeof payload.ctaText === 'string') lp.ctaText = payload.ctaText;
    if (Array.isArray(payload.highlights)) {
      lp.highlights = payload.highlights.map((h) => String(h));
    }
    lp.status = 'draft';
    lp.approvedAt = undefined;
    lp.approvedBy = undefined;
    lp.updatedAt = now;
    targetLabel = 'Event Landing Page';
  } else if (campaign.drafts.registrationForm?.id === assetId) {
    const form = campaign.drafts.registrationForm;
    if (typeof payload.formTitle === 'string') form.formTitle = payload.formTitle;
    if (typeof payload.introText === 'string') form.introText = payload.introText;
    if (typeof payload.submitLabel === 'string') form.submitLabel = payload.submitLabel;
    if (Array.isArray(payload.fields)) {
      form.fields = payload.fields as RegistrationFormAsset['fields'];
    }
    form.status = 'draft';
    form.approvedAt = undefined;
    form.approvedBy = undefined;
    form.updatedAt = now;
    targetLabel = 'Registration Form';
  } else {
    throw new WorkflowError(404, 'ASSET_NOT_FOUND', `Asset "${assetId}" not found.`);
  }

  campaign.updatedAt = now;
  saveCampaign(campaign);
  appendAuditLog({
    user,
    action: 'asset.edited',
    campaignId: campaign.id,
    target: targetLabel,
    details: `Edited ${targetLabel} (approval reset to draft).`,
  });

  return campaign;
}

export async function regenerateAsset(
  campaignId: string,
  assetId: string,
  user: DemoUser
): Promise<Campaign> {
  const campaign = getCampaignById(campaignId);
  if (!campaign) {
    throw new WorkflowError(404, 'NOT_FOUND', 'Campaign not found.');
  }
  if (campaign.status === 'launched') {
    throw new WorkflowError(409, 'ALREADY_LAUNCHED', 'Cannot regenerate assets after launch.');
  }

  const generator = getTextGenerator();
  const variant = Math.floor(Math.random() * 100) + 1;
  const now = new Date().toISOString();
  let targetLabel = assetId;

  const ad = campaign.drafts.ads.find((a) => a.id === assetId);
  if (ad) {
    const fresh = await generator.generateAdCopy(campaign.brief, ad.channel, variant);
    ad.headline = fresh.headline;
    ad.body = fresh.body;
    ad.cta = fresh.cta;
    ad.status = 'draft';
    ad.approvedAt = undefined;
    ad.approvedBy = undefined;
    ad.updatedAt = now;
    targetLabel = `${CHANNEL_CATALOG[ad.channel].label} Ad Copy`;
  } else if (campaign.drafts.landingPage?.id === assetId) {
    const fresh = await generator.generateLandingPage(campaign.brief, variant);
    campaign.drafts.landingPage = {
      ...campaign.drafts.landingPage,
      ...fresh,
      status: 'draft',
      approvedAt: undefined,
      approvedBy: undefined,
      updatedAt: now,
    };
    targetLabel = 'Event Landing Page';
  } else if (campaign.drafts.registrationForm?.id === assetId) {
    const fresh = await generator.generateRegistrationForm(campaign.brief, variant);
    campaign.drafts.registrationForm = {
      ...campaign.drafts.registrationForm,
      ...fresh,
      status: 'draft',
      approvedAt: undefined,
      approvedBy: undefined,
      updatedAt: now,
    };
    targetLabel = 'Registration Form';
  } else {
    throw new WorkflowError(404, 'ASSET_NOT_FOUND', `Asset "${assetId}" not found.`);
  }

  campaign.updatedAt = now;
  saveCampaign(campaign);
  appendAuditLog({
    user,
    action: 'asset.regenerated',
    campaignId: campaign.id,
    target: targetLabel,
    details: `Regenerated ${targetLabel} via ${generator.providerName}.`,
  });

  return campaign;
}

export function approveAsset(
  campaignId: string,
  assetId: string,
  user: DemoUser
): { campaign: Campaign; check: CheckResult } {
  const campaign = getCampaignById(campaignId);
  if (!campaign) {
    throw new WorkflowError(404, 'NOT_FOUND', 'Campaign not found.');
  }
  if (campaign.status === 'launched') {
    throw new WorkflowError(409, 'ALREADY_LAUNCHED', 'Campaign has already been launched.');
  }
  if (campaign.status !== 'drafts') {
    throw new WorkflowError(
      409,
      'PLAN_NOT_APPROVED',
      'Approve the channel plan before approving individual assets.'
    );
  }

  const now = new Date().toISOString();
  let check: CheckResult;
  let targetLabel = assetId;

  const ad = campaign.drafts.ads.find((a) => a.id === assetId);
  if (ad) {
    check = checkAdCopy(ad);
    targetLabel = `${CHANNEL_CATALOG[ad.channel].label} Ad Copy`;
    if (!check.passed) {
      appendAuditLog({
        user,
        action: 'asset.approval_blocked',
        campaignId: campaign.id,
        target: targetLabel,
        details: `Blocked approval: ${check.violations.map((v) => v.message).join(' | ')}`,
      });
      throw new WorkflowError(
        422,
        'COMPLIANCE_CHECK_FAILED',
        `Approval blocked by compliance checks for ${targetLabel}.`,
        { violations: check.violations }
      );
    }
    ad.status = 'approved';
    ad.approvedAt = now;
    ad.approvedBy = user.email;
    ad.updatedAt = now;
  } else if (campaign.drafts.landingPage?.id === assetId) {
    const lp = campaign.drafts.landingPage;
    check = checkLandingPage(lp);
    targetLabel = 'Event Landing Page';
    if (!check.passed) {
      appendAuditLog({
        user,
        action: 'asset.approval_blocked',
        campaignId: campaign.id,
        target: targetLabel,
        details: `Blocked approval: ${check.violations.map((v) => v.message).join(' | ')}`,
      });
      throw new WorkflowError(
        422,
        'COMPLIANCE_CHECK_FAILED',
        'Approval blocked by compliance checks for Event Landing Page.',
        { violations: check.violations }
      );
    }
    lp.status = 'approved';
    lp.approvedAt = now;
    lp.approvedBy = user.email;
    lp.updatedAt = now;
  } else if (campaign.drafts.registrationForm?.id === assetId) {
    const form = campaign.drafts.registrationForm;
    check = checkRegistrationForm(form);
    targetLabel = 'Registration Form';
    if (!check.passed) {
      appendAuditLog({
        user,
        action: 'asset.approval_blocked',
        campaignId: campaign.id,
        target: targetLabel,
        details: `Blocked approval: ${check.violations.map((v) => v.message).join(' | ')}`,
      });
      throw new WorkflowError(
        422,
        'COMPLIANCE_CHECK_FAILED',
        'Approval blocked by compliance checks for Registration Form.',
        { violations: check.violations }
      );
    }
    form.status = 'approved';
    form.approvedAt = now;
    form.approvedBy = user.email;
    form.updatedAt = now;
  } else {
    throw new WorkflowError(404, 'ASSET_NOT_FOUND', `Asset "${assetId}" not found.`);
  }

  campaign.updatedAt = now;
  saveCampaign(campaign);
  appendAuditLog({
    user,
    action: 'asset.approved',
    campaignId: campaign.id,
    target: targetLabel,
    details: `Approved ${targetLabel} after passing all compliance checks.`,
  });

  return { campaign, check };
}

export function launchCampaign(campaignId: string, confirmed: boolean, user: DemoUser): Campaign {
  const campaign = getCampaignById(campaignId);
  if (!campaign) {
    throw new WorkflowError(404, 'NOT_FOUND', 'Campaign not found.');
  }
  if (campaign.status === 'launched') {
    throw new WorkflowError(409, 'ALREADY_LAUNCHED', 'Campaign is already live.');
  }
  if (campaign.status !== 'drafts') {
    throw new WorkflowError(
      409,
      'PLAN_NOT_APPROVED',
      'Campaign plan must be approved and drafts created before launching.'
    );
  }
  if (!confirmed) {
    throw new WorkflowError(
      400,
      'CONFIRMATION_REQUIRED',
      'Explicit launch confirmation is required.'
    );
  }

  const unapproved: string[] = [];

  for (const ad of campaign.drafts.ads) {
    if (ad.status !== 'approved' || !checkAdCopy(ad).passed) {
      unapproved.push(`${CHANNEL_CATALOG[ad.channel].label} Ad Copy`);
    }
  }
  if (
    !campaign.drafts.landingPage ||
    campaign.drafts.landingPage.status !== 'approved' ||
    !checkLandingPage(campaign.drafts.landingPage).passed
  ) {
    unapproved.push('Event Landing Page');
  }
  if (
    !campaign.drafts.registrationForm ||
    campaign.drafts.registrationForm.status !== 'approved' ||
    !checkRegistrationForm(campaign.drafts.registrationForm).passed
  ) {
    unapproved.push('Registration Form');
  }

  if (unapproved.length > 0) {
    throw new WorkflowError(
      409,
      'UNAPPROVED_ASSETS',
      `Cannot launch until every asset is approved and passes checks. Pending: ${unapproved.join(', ')}.`,
      { unapproved }
    );
  }

  const now = new Date().toISOString();
  const slug = campaign.drafts.landingPage!.slug;
  const selectedRecs = campaign.recommendations.filter((r) => r.selected);

  const items: LiveDeploymentItem[] = [
    ...campaign.drafts.ads.map((ad) => {
      const rec = selectedRecs.find((r) => r.channel === ad.channel);
      return {
        id: ad.id,
        assetType: 'ad_copy' as const,
        label: `${CHANNEL_CATALOG[ad.channel].label} Campaign`,
        channel: ad.channel,
        liveId: `live_${ad.channel}_${crypto.randomBytes(3).toString('hex')}`,
        destinationUrl: `https://connected.example.edu/events/${slug}?utm_source=${ad.channel}`,
        budget: rec?.budget ?? 0,
        estimatedRegistrations: rec?.estimatedRegistrations ?? 0,
        status: 'live' as const,
      };
    }),
    {
      id: campaign.drafts.landingPage!.id,
      assetType: 'landing_page',
      label: `Landing Page: ${campaign.drafts.landingPage!.heroHeadline}`,
      liveId: `live_lp_${crypto.randomBytes(3).toString('hex')}`,
      destinationUrl: `https://connected.example.edu/events/${slug}`,
      status: 'live',
    },
    {
      id: campaign.drafts.registrationForm!.id,
      assetType: 'registration_form',
      label: `Registration Form: ${campaign.drafts.registrationForm!.formTitle}`,
      liveId: `live_form_${crypto.randomBytes(3).toString('hex')}`,
      destinationUrl: `https://connected.example.edu/events/${slug}#register`,
      status: 'live',
    },
  ];

  const totalBudget = selectedRecs.reduce((sum, r) => sum + r.budget, 0);
  const projectedRegistrations = selectedRecs.reduce(
    (sum, r) => sum + r.estimatedRegistrations,
    0
  );

  campaign.status = 'launched';
  campaign.updatedAt = now;
  campaign.launch = {
    launchedAt: now,
    launchedBy: user.email,
    totalBudget,
    projectedRegistrations,
    items,
  };

  saveCampaign(campaign);
  appendAuditLog({
    user,
    action: 'campaign.launched',
    campaignId: campaign.id,
    target: campaign.brief.title,
    details: `Launched ${items.length} assets (${campaign.drafts.ads.length} channels, landing page, registration form). Total budget $${totalBudget.toLocaleString()}, projected ${projectedRegistrations} registrations.`,
  });

  return campaign;
}
