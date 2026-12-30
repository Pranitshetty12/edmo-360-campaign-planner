import { NextRequest, NextResponse } from 'next/server';
import { ROLE_COOKIE_NAME, resolveUserFromRequest } from '@/lib/auth';
import { getTextGenerator } from '@/lib/generator';
import { DEMO_USERS, UserRole } from '@/lib/types';

export async function GET(request: NextRequest) {
  const user = resolveUserFromRequest(request);
  const generator = getTextGenerator();
  return NextResponse.json({
    user,
    users: Object.values(DEMO_USERS),
    generatorProvider: generator.providerName,
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { role?: string };
  const role: UserRole = body.role === 'admissions' ? 'admissions' : 'marketing';
  const user = DEMO_USERS[role];
  const generator = getTextGenerator();

  const response = NextResponse.json({
    user,
    users: Object.values(DEMO_USERS),
    generatorProvider: generator.providerName,
  });

  response.cookies.set(ROLE_COOKIE_NAME, role, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
