import { NextRequest, NextResponse } from 'next/server';
import { guardMarketing, handleRouteError } from '@/lib/api-helpers';
import { editAsset, regenerateAsset } from '@/lib/workflow';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const { id, assetId } = await context.params;
  const guard = guardMarketing(request, `PATCH /api/campaigns/${id}/assets/${assetId}`);
  if (!guard.ok) return guard.response;

  try {
    const payload = (await request.json()) as Record<string, unknown>;
    const campaign = editAsset(id, assetId, payload, guard.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const { id, assetId } = await context.params;
  const guard = guardMarketing(request, `POST /api/campaigns/${id}/assets/${assetId}`);
  if (!guard.ok) return guard.response;

  try {
    const campaign = await regenerateAsset(id, assetId, guard.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleRouteError(err);
  }
}
