import { NextRequest, NextResponse } from 'next/server';
import { guardMarketing, handleRouteError } from '@/lib/api-helpers';
import { getTextGenerator } from '@/lib/generator';
import { getCampaignById } from '@/lib/storage';
import { createCampaignFromBrief } from '@/lib/workflow';

export async function POST(request: NextRequest) {
  const guard = guardMarketing(request, 'POST /api/chat');
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as { message?: string; campaignId?: string };
    const message = (body.message ?? '').trim();
    if (!message) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Please enter a message.' },
        { status: 400 }
      );
    }

    const generator = getTextGenerator();
    const intent = await generator.parseChatPrompt(message);

    if (intent.type === 'create_brief') {
      const campaign = await createCampaignFromBrief(intent.brief, guard.user);
      return NextResponse.json({
        reply: `${intent.summary} Generated ${campaign.recommendations.length} channel options. Review the mix and confirm below when you want to approve the plan.`,
        campaign,
        pendingConfirmation: {
          action: 'approve_plan',
          campaignId: campaign.id,
          label: 'Confirm & approve channel plan',
          description: `Approve ${campaign.recommendations.filter((r) => r.selected).length} selected channels and generate ad copy, landing page, and registration form drafts.`,
        },
      });
    }

    if (
      intent.type === 'approve_plan' ||
      intent.type === 'approve_all_drafts' ||
      intent.type === 'launch_campaign'
    ) {
      const activeCampaign = body.campaignId ? getCampaignById(body.campaignId) : undefined;
      if (!activeCampaign) {
        return NextResponse.json({
          reply:
            'No active campaign is selected yet. First describe an event, such as: "Plan a webinar for the Online MBA on Jan 14 with $4,000".',
        });
      }

      if (intent.type === 'approve_plan') {
        return NextResponse.json({
          reply: intent.summary,
          pendingConfirmation: {
            action: 'approve_plan',
            campaignId: activeCampaign.id,
            label: 'Confirm & approve channel plan',
            description: `Approve the selected options for "${activeCampaign.brief.title}" and generate all drafts.`,
          },
        });
      }

      if (intent.type === 'approve_all_drafts') {
        return NextResponse.json({
          reply: intent.summary,
          pendingConfirmation: {
            action: 'approve_all_drafts',
            campaignId: activeCampaign.id,
            label: 'Confirm & approve all compliant drafts',
            description: `Run server compliance checks on every draft asset in "${activeCampaign.brief.title}" and approve all passing assets.`,
          },
        });
      }

      return NextResponse.json({
        reply: intent.summary,
        pendingConfirmation: {
          action: 'launch_campaign',
          campaignId: activeCampaign.id,
          label: 'Confirm & launch campaign',
          description: `Launch "${activeCampaign.brief.title}" across all approved channels (simulated). Blocked by the server if any asset is unapproved.`,
        },
      });
    }

    return NextResponse.json({
      reply: intent.summary,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
