import { NextRequest, NextResponse } from 'next/server';
import { guardMarketing } from '@/lib/api-helpers';
import { listAuditLogs } from '@/lib/storage';

export async function GET(request: NextRequest) {
  const guard = guardMarketing(request, 'GET /api/audit');
  if (!guard.ok) return guard.response;

  const campaignId = request.nextUrl.searchParams.get('campaignId') || undefined;
  const logs = listAuditLogs(campaignId);
  return NextResponse.json({ logs });
}
