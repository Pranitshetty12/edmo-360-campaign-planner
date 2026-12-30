import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET as getAudit } from '@/app/api/audit/route';
import { GET as getCampaigns, POST as postCampaign } from '@/app/api/campaigns/route';
import { POST as postApprovePlan } from '@/app/api/campaigns/[id]/approve-plan/route';
import { POST as postLaunch } from '@/app/api/campaigns/[id]/launch/route';
import { POST as postChat } from '@/app/api/chat/route';
import { listAuditLogs } from '@/lib/storage';

let tmpStorePath: string;

beforeEach(() => {
  tmpStorePath = path.join(os.tmpdir(), `edmo-rbac-test-${Date.now()}-${Math.random()}.json`);
  process.env.EDMO_STORE_PATH = tmpStorePath;
  process.env.EDMO_FORCE_TEMPLATE = 'true';
});

afterEach(() => {
  delete process.env.EDMO_STORE_PATH;
  delete process.env.EDMO_FORCE_TEMPLATE;
  if (fs.existsSync(tmpStorePath)) {
    fs.unlinkSync(tmpStorePath);
  }
});

describe('Server-side role access enforcement (Marketing vs Admissions Advisor)', () => {
  it('blocks Admissions advisor via header from listing or creating campaigns (403)', async () => {
    const getReq = new NextRequest('http://localhost:3000/api/campaigns', {
      headers: { 'x-edmo-role': 'admissions' },
    });
    const getRes = await getCampaigns(getReq);
    expect(getRes.status).toBe(403);

    const postReq = new NextRequest('http://localhost:3000/api/campaigns', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-edmo-role': 'admissions',
      },
      body: JSON.stringify({
        eventType: 'Webinar',
        program: 'Online MBA',
        title: 'Blocked Brief',
        dateTime: '2027-01-14T18:00',
        audience: 'Prospective students',
        registrationGoal: 80,
        paidBudget: 3000,
      }),
    });
    const postRes = await postCampaign(postReq);
    expect(postRes.status).toBe(403);

    const logs = listAuditLogs();
    expect(logs.filter((l) => l.action === 'access.denied').length).toBe(2);
    expect(logs[0].userEmail).toBe('david.okafor@example.edu');
  });

  it('blocks Admissions advisor via cookie from approve-plan, launch, chat, and audit APIs', async () => {
    const cookieHeader = { cookie: 'edmo_role=admissions' };

    const approveRes = await postApprovePlan(
      new NextRequest('http://localhost:3000/api/campaigns/cmp_1/approve-plan', {
        method: 'POST',
        headers: cookieHeader,
      }),
      { params: Promise.resolve({ id: 'cmp_1' }) }
    );
    expect(approveRes.status).toBe(403);

    const launchRes = await postLaunch(
      new NextRequest('http://localhost:3000/api/campaigns/cmp_1/launch', {
        method: 'POST',
        headers: { ...cookieHeader, 'content-type': 'application/json' },
        body: JSON.stringify({ confirmed: true }),
      }),
      { params: Promise.resolve({ id: 'cmp_1' }) }
    );
    expect(launchRes.status).toBe(403);

    const chatRes = await postChat(
      new NextRequest('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: { ...cookieHeader, 'content-type': 'application/json' },
        body: JSON.stringify({ message: 'Plan a webinar for Online MBA' }),
      })
    );
    expect(chatRes.status).toBe(403);

    const auditRes = await getAudit(
      new NextRequest('http://localhost:3000/api/audit', { headers: cookieHeader })
    );
    expect(auditRes.status).toBe(403);
  });

  it('allows Marketing user full API access to create and list campaigns', async () => {
    const postReq = new NextRequest('http://localhost:3000/api/campaigns', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-edmo-role': 'marketing',
      },
      body: JSON.stringify({
        eventType: 'Webinar',
        program: 'Online MBA',
        title: 'Online MBA Webinar',
        dateTime: '2027-01-14T18:00',
        audience: 'Working professionals',
        registrationGoal: 120,
        paidBudget: 4000,
      }),
    });
    const postRes = await postCampaign(postReq);
    expect(postRes.status).toBe(201);

    const getRes = await getCampaigns(
      new NextRequest('http://localhost:3000/api/campaigns', {
        headers: { 'x-edmo-role': 'marketing' },
      })
    );
    expect(getRes.status).toBe(200);
    const body = (await getRes.json()) as { campaigns: unknown[] };
    expect(body.campaigns.length).toBe(1);
  });
});
