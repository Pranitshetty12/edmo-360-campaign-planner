import { NextRequest, NextResponse } from 'next/server';
import { guardMarketing, handleRouteError } from '@/lib/api-helpers';
import { launchCampaign } from '@/lib/workflow';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const guard = guardMarketing(request, `POST /api/campaigns/${id}/launch`);
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json().catch(() => ({}))) as { confirmed?: boolean };
    const campaign = launchCampaign(id, Boolean(body.confirmed), guard.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleRouteError(err);
  }
}
