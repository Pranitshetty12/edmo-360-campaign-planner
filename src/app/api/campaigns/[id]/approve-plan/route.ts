import { NextRequest, NextResponse } from 'next/server';
import { guardMarketing, handleRouteError } from '@/lib/api-helpers';
import { approvePlanAndGenerateDrafts } from '@/lib/workflow';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const guard = guardMarketing(request, `POST /api/campaigns/${id}/approve-plan`);
  if (!guard.ok) return guard.response;

  try {
    const campaign = await approvePlanAndGenerateDrafts(id, guard.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleRouteError(err);
  }
}
