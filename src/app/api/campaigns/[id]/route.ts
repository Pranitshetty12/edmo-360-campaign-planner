import { NextRequest, NextResponse } from 'next/server';
import { guardMarketing } from '@/lib/api-helpers';
import { checkAdCopy, checkLandingPage, checkRegistrationForm } from '@/lib/checks';
import { getCampaignById } from '@/lib/storage';
import { CheckResult } from '@/lib/types';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const guard = guardMarketing(request, `GET /api/campaigns/${id}`);
  if (!guard.ok) return guard.response;

  const campaign = getCampaignById(id);
  if (!campaign) {
    return NextResponse.json(
      { error: 'NOT_FOUND', message: 'Campaign not found.' },
      { status: 404 }
    );
  }

  const checks: Record<string, CheckResult> = {};
  for (const ad of campaign.drafts.ads) {
    checks[ad.id] = checkAdCopy(ad);
  }
  if (campaign.drafts.landingPage) {
    checks[campaign.drafts.landingPage.id] = checkLandingPage(campaign.drafts.landingPage);
  }
  if (campaign.drafts.registrationForm) {
    checks[campaign.drafts.registrationForm.id] = checkRegistrationForm(
      campaign.drafts.registrationForm
    );
  }

  return NextResponse.json({ campaign, checks });
}
