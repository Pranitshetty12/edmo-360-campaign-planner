import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { guardMarketing, handleRouteError } from '@/lib/api-helpers';
import { updateRecommendations } from '@/lib/workflow';

const patchSchema = z.object({
  updates: z
    .array(
      z.object({
        id: z.string().min(1),
        selected: z.boolean().optional(),
        budget: z.coerce.number().min(0).max(1000000).optional(),
      })
    )
    .min(1),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const guard = guardMarketing(request, `PATCH /api/campaigns/${id}/recommendations`);
  if (!guard.ok) return guard.response;

  try {
    const raw = await request.json();
    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Invalid recommendation updates.',
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const campaign = updateRecommendations(id, parsed.data.updates, guard.user);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleRouteError(err);
  }
}
