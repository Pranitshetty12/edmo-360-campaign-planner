import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listAuditLogs, getCampaignById } from '@/lib/storage';
import { DEMO_USERS, EventBrief } from '@/lib/types';
import {
  approveAsset,
  approvePlanAndGenerateDrafts,
  createCampaignFromBrief,
  editAsset,
  launchCampaign,
  updateRecommendations,
  WorkflowError,
} from '@/lib/workflow';

const SAMPLE_BRIEF: EventBrief = {
  eventType: 'Webinar',
  program: 'Online MBA',
  title: 'Online MBA Spring Executive Webinar',
  dateTime: '2027-01-14T18:00',
  audience: 'Working professionals with 3-8 years of experience',
  registrationGoal: 120,
  paidBudget: 4000,
};

let tmpStorePath: string;

beforeEach(() => {
  tmpStorePath = path.join(os.tmpdir(), `edmo-workflow-test-${Date.now()}-${Math.random()}.json`);
  process.env.EDMO_STORE_PATH = tmpStorePath;
  process.env.EDMO_FORCE_TEMPLATE = 'true';
});

afterEach(() => {
  delete process.env.EDMO_STORE_PATH;
  delete process.env.EDMO_FORCE_TEMPLATE;
  if (fs.existsSync(tmpStorePath)) {
    fs.unlinkSync(tmpStorePath);
  }
});

describe('Campaign approval gates, persistence, and audit logging', () => {
  it('blocks plan approval when zero channels are selected', async () => {
    const campaign = await createCampaignFromBrief(SAMPLE_BRIEF, DEMO_USERS.marketing);
    updateRecommendations(
      campaign.id,
      campaign.recommendations.map((r) => ({ id: r.id, selected: false })),
      DEMO_USERS.marketing
    );

    await expect(
      approvePlanAndGenerateDrafts(campaign.id, DEMO_USERS.marketing)
    ).rejects.toMatchObject({ status: 422, code: 'NO_CHANNELS_SELECTED' });
  });

  it('blocks server approval when Google ad exceeds 30-char headline and logs audit event', async () => {
    const campaign = await createCampaignFromBrief(SAMPLE_BRIEF, DEMO_USERS.marketing);
    await approvePlanAndGenerateDrafts(campaign.id, DEMO_USERS.marketing);

    editAsset(
      campaign.id,
      'ad_google_search',
      { headline: 'This Google Search Headline Is Definitely Over Thirty Chars' },
      DEMO_USERS.marketing
    );

    expect(() =>
      approveAsset(campaign.id, 'ad_google_search', DEMO_USERS.marketing)
    ).toThrowError(WorkflowError);

    try {
      approveAsset(campaign.id, 'ad_google_search', DEMO_USERS.marketing);
    } catch (err) {
      const wf = err as WorkflowError;
      expect(wf.status).toBe(422);
      expect(wf.code).toBe('COMPLIANCE_CHECK_FAILED');
    }

    const logs = listAuditLogs(campaign.id);
    expect(logs.some((l) => l.action === 'asset.approval_blocked')).toBe(true);
  });

  it('resets asset approval when edited after approval', async () => {
    const campaign = await createCampaignFromBrief(SAMPLE_BRIEF, DEMO_USERS.marketing);
    await approvePlanAndGenerateDrafts(campaign.id, DEMO_USERS.marketing);

    approveAsset(campaign.id, 'lp_main', DEMO_USERS.marketing);
    expect(getCampaignById(campaign.id)?.drafts.landingPage?.status).toBe('approved');

    editAsset(
      campaign.id,
      'lp_main',
      { heroHeadline: 'Updated Online MBA Webinar Headline' },
      DEMO_USERS.marketing
    );
    expect(getCampaignById(campaign.id)?.drafts.landingPage?.status).toBe('draft');
  });

  it('blocks campaign launch until every single asset is approved and confirmed', async () => {
    const campaign = await createCampaignFromBrief(SAMPLE_BRIEF, DEMO_USERS.marketing);
    const drafted = await approvePlanAndGenerateDrafts(campaign.id, DEMO_USERS.marketing);

    // Approve all ads and landing page, leave registration form unapproved
    for (const ad of drafted.drafts.ads) {
      approveAsset(campaign.id, ad.id, DEMO_USERS.marketing);
    }
    approveAsset(campaign.id, 'lp_main', DEMO_USERS.marketing);

    // Launch must be blocked because form_main is not approved
    expect(() => launchCampaign(campaign.id, true, DEMO_USERS.marketing)).toThrowError(
      /Registration Form/
    );

    // Approve form, then verify launch without explicit confirmation is blocked
    approveAsset(campaign.id, 'form_main', DEMO_USERS.marketing);
    try {
      launchCampaign(campaign.id, false, DEMO_USERS.marketing);
      expect.unreachable('Expected confirmation error');
    } catch (err) {
      const wf = err as WorkflowError;
      expect(wf.status).toBe(400);
      expect(wf.code).toBe('CONFIRMATION_REQUIRED');
    }

    // Confirmed launch succeeds and persists
    const launched = launchCampaign(campaign.id, true, DEMO_USERS.marketing);
    expect(launched.status).toBe('launched');
    expect(launched.launch?.items.length).toBe(drafted.drafts.ads.length + 2);

    // Verify persistence across reload/read and audit trail completeness
    const reloaded = getCampaignById(campaign.id);
    expect(reloaded?.status).toBe('launched');

    const logs = listAuditLogs(campaign.id);
    expect(logs.some((l) => l.action === 'plan.approved')).toBe(true);
    expect(logs.some((l) => l.action === 'asset.approved')).toBe(true);
    expect(logs.some((l) => l.action === 'campaign.launched')).toBe(true);
    expect(logs.every((l) => l.userEmail === 'maya.chen@example.edu')).toBe(true);
  });
});
