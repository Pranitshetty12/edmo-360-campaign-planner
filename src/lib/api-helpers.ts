import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingAccess } from './auth';
import { appendAuditLog } from './storage';
import { DemoUser } from './types';
import { WorkflowError } from './workflow';

export function guardMarketing(
  request: NextRequest | Request,
  target: string
): { ok: true; user: DemoUser } | { ok: false; response: NextResponse } {
  const auth = requireMarketingAccess(request);
  if (!auth.ok) {
    appendAuditLog({
      user: auth.user,
      action: 'access.denied',
      target,
      details: `Blocked ${auth.user.role} user (${auth.user.email}) from accessing ${target}.`,
    });
    return { ok: false, response: auth.response };
  }
  return { ok: true, user: auth.user };
}

export function handleRouteError(err: unknown): NextResponse {
  if (err instanceof WorkflowError) {
    return NextResponse.json(
      {
        error: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
      { status: err.status }
    );
  }
  console.error('[EDMO API Error]', err);
  return NextResponse.json(
    {
      error: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    },
    { status: 500 }
  );
}
