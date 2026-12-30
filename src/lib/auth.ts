import { NextRequest, NextResponse } from 'next/server';
import { DEMO_USERS, DemoUser, UserRole } from './types';

export const ROLE_COOKIE_NAME = 'edmo_role';

export function parseRole(value: string | undefined | null): UserRole {
  if (value === 'admissions') return 'admissions';
  return 'marketing';
}

export function resolveUserFromRequest(request: NextRequest | Request): DemoUser {
  const headerRole = request.headers.get('x-edmo-role');
  if (headerRole === 'marketing' || headerRole === 'admissions') {
    return DEMO_USERS[headerRole];
  }

  if ('cookies' in request && typeof request.cookies?.get === 'function') {
    const cookieVal = request.cookies.get(ROLE_COOKIE_NAME)?.value;
    if (cookieVal === 'marketing' || cookieVal === 'admissions') {
      return DEMO_USERS[cookieVal];
    }
  } else {
    const cookieHeader = request.headers.get('cookie') ?? '';
    const match = cookieHeader.match(/(?:^|;\s*)edmo_role=([^;]+)/);
    if (match && (match[1] === 'marketing' || match[1] === 'admissions')) {
      return DEMO_USERS[match[1]];
    }
  }

  return DEMO_USERS.marketing;
}

export function requireMarketingAccess(
  request: NextRequest | Request
): { ok: true; user: DemoUser } | { ok: false; user: DemoUser; response: NextResponse } {
  const user = resolveUserFromRequest(request);
  if (user.role !== 'marketing') {
    return {
      ok: false,
      user,
      response: NextResponse.json(
        {
          error: 'Forbidden',
          code: 'ROLE_FORBIDDEN',
          message:
            'Admissions advisors do not have permission to access or modify the EDMO 360 Campaign Planner.',
          user: {
            name: user.name,
            email: user.email,
            role: user.role,
          },
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
