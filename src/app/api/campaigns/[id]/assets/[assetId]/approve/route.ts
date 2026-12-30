import { NextRequest, NextResponse } from 'next/server';
import { guardMarketing, handleRouteError } from '@/lib/api-helpers';
import { approveAsset } from '@/lib/workflow';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const { id, assetId } = await context.params;
  const guard = guardMarketing(request, `POST /api/campaigns/${id}/assets/${assetId}/approve`);
  if (!guard.ok) return guard.response;

  try {
    const { campaign, check } = approveAsset(id, assetId, guard.user);
    return NextResponse.json({ campaign, check });
  } catch (err) {
    return handleRouteError(err);
  }
}
