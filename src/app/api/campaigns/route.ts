import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { guardMarketing, handleRouteError } from '@/lib/api-helpers';
import { listCampaigns } from '@/lib/storage';
import { createCampaignFromBrief } from '@/lib/workflow';

const briefSchema = z.object({
  eventType: z.enum([
    'Webinar',
    'Open House',
    'Info Session',
    'Campus Tour',
    'Application Workshop',
  ]),
  program: z.string().trim().min(2, 'Program is required').max(120),
  title: z.string().trim().min(3, 'Event title is required').max(140),
  dateTime: z.string().trim().min(4, 'Date and time are required').max(60),
  audience: z.string().trim().min(3, 'Target audience is required').max(200),
  registrationGoal: z.coerce.number().int().min(1, 'Goal must be at least 1').max(50000),
  paidBudget: z.coerce.number().min(0, 'Paid budget cannot be negative').max(1000000),
});

export async function GET(request: NextRequest) {
  const guard = guardMarketing(request, 'GET /api/campaigns');
  if (!guard.ok) return guard.response;

  const campaigns = listCampaigns();
  return NextResponse.json({ campaigns });
}

export async function POST(request: NextRequest) {
  const guard = guardMarketing(request, 'POST /api/campaigns');
  if (!guard.ok) return guard.response;

  try {
    const raw = await request.json();
    const parsed = briefSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Please check the event brief fields.',
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const campaign = await createCampaignFromBrief(parsed.data, guard.user);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
