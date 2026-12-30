'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  GraduationCap,
  History,
  Lock,
  Plus,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  AuditLogEntry,
  Campaign,
  CheckViolation,
  DemoUser,
  EventBrief,
  UserRole,
} from '@/lib/types';
import { AuditDrawer } from './AuditDrawer';
import { BriefForm } from './BriefForm';
import { ChatPanel, PendingChatAction } from './ChatPanel';
import { DraftsStep } from './DraftsStep';
import { LaunchStep } from './LaunchStep';
import { RecommendationsStep } from './RecommendationsStep';

type ViewStep = 'brief' | 'recommendations' | 'drafts' | 'launch';

export function CampaignPlannerApp() {
  const [user, setUser] = useState<DemoUser | null>(null);
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [provider, setProvider] = useState<string>('template-offline-v1');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [viewStep, setViewStep] = useState<ViewStep>('brief');
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditOpen, setAuditOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [apiProbeResult, setApiProbeResult] = useState<string | null>(null);

  const activeCampaign = campaigns.find((c) => c.id === activeCampaignId) ?? null;

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3500);
  }

  const refreshData = useCallback(async (role: UserRole, preferredCampaignId?: string | null) => {
    if (role !== 'marketing') {
      setCampaigns([]);
      setAuditLogs([]);
      return;
    }

    const [cmpRes, audRes] = await Promise.all([
      fetch('/api/campaigns', { cache: 'no-store' }),
      fetch('/api/audit', { cache: 'no-store' }),
    ]);

    if (cmpRes.ok) {
      const data = (await cmpRes.json()) as { campaigns: Campaign[] };
      setCampaigns(data.campaigns);
      let nextId: string | null = null;
      setActiveCampaignId((prev) => {
        const target = preferredCampaignId !== undefined ? preferredCampaignId : prev;
        if (target && data.campaigns.some((c) => c.id === target)) {
          nextId = target;
          return target;
        }
        nextId = data.campaigns[0]?.id ?? null;
        return nextId;
      });
      if (preferredCampaignId === undefined) {
        const first = data.campaigns.find((c) => c.id === nextId) ?? data.campaigns[0];
        if (first) {
          setViewStep((curr) =>
            curr === 'brief'
              ? first.status === 'launched'
                ? 'launch'
                : first.status === 'drafts'
                  ? 'drafts'
                  : 'recommendations'
              : curr
          );
        }
      }
    }
    if (audRes.ok) {
      const data = (await audRes.json()) as { logs: AuditLogEntry[] };
      setAuditLogs(data.logs);
    }
  }, []);

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        const data = (await res.json()) as {
          user: DemoUser;
          users: DemoUser[];
          generatorProvider: string;
        };
        setUser(data.user);
        setUsers(data.users);
        setProvider(data.generatorProvider);
        await refreshData(data.user.role);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [refreshData]);

  async function handleSwitchRole(role: UserRole) {
    setApiProbeResult(null);
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    const data = (await res.json()) as {
      user: DemoUser;
      users: DemoUser[];
      generatorProvider: string;
    };
    setUser(data.user);
    setUsers(data.users);
    setProvider(data.generatorProvider);
    await refreshData(data.user.role);
    showToast(`Switched user to ${data.user.name} (${data.user.role})`);
  }

  async function handleProbeForbiddenApi() {
    const res = await fetch('/api/campaigns', { cache: 'no-store' });
    const body = await res.json();
    setApiProbeResult(`HTTP ${res.status} — ${JSON.stringify(body)}`);
  }

  async function handleCreateBrief(brief: EventBrief) {
    setBusy(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brief),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to create campaign brief.');
      }
      const created = data.campaign as Campaign;
      await refreshData('marketing', created.id);
      setActiveCampaignId(created.id);
      setViewStep('recommendations');
      showToast('Channel recommendations generated.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateRecommendations(
    updates: { id: string; selected?: boolean; budget?: number }[]
  ) {
    if (!activeCampaign) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/recommendations`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update recommendations.');
      await refreshData('marketing', activeCampaign.id);
      showToast('Channel budgets and selections saved.');
    } finally {
      setBusy(false);
    }
  }

  async function handleApprovePlan(targetCampaignId?: string) {
    const id = targetCampaignId ?? activeCampaign?.id;
    if (!id) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${id}/approve-plan`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Unable to approve plan.');
      await refreshData('marketing', id);
      setViewStep('drafts');
      showToast('Plan approved and campaign drafts generated.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEditAsset(assetId: string, payload: Record<string, unknown>) {
    if (!activeCampaign) return;
    setBusyAssetId(assetId);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/assets/${assetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save draft.');
      await refreshData('marketing', activeCampaign.id);
      showToast('Draft updated (approval reset).');
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleRegenerateAsset(assetId: string) {
    if (!activeCampaign) return;
    setBusyAssetId(assetId);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/assets/${assetId}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to regenerate draft.');
      await refreshData('marketing', activeCampaign.id);
      showToast('Asset regenerated.');
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleApproveAsset(
    assetId: string,
    targetCampaignId?: string
  ): Promise<{ ok: boolean; violations?: CheckViolation[]; message?: string }> {
    const id = targetCampaignId ?? activeCampaign?.id;
    if (!id) return { ok: false, message: 'No active campaign.' };
    setBusyAssetId(assetId);
    try {
      const res = await fetch(`/api/campaigns/${id}/assets/${assetId}/approve`, {
        method: 'POST',
      });
      const data = await res.json();
      await refreshData('marketing', id);
      if (!res.ok) {
        return {
          ok: false,
          message: data.message,
          violations: data.details?.violations,
        };
      }
      showToast('Asset passed compliance checks and was approved.');
      return { ok: true };
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleLaunch(targetCampaignId?: string) {
    const id = targetCampaignId ?? activeCampaign?.id;
    if (!id) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${id}/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmed: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Launch blocked by server.');
      await refreshData('marketing', id);
      setViewStep('launch');
      showToast('Campaigns launched (simulated).');
    } finally {
      setBusy(false);
    }
  }

  async function handleChatSend(message: string) {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, campaignId: activeCampaign?.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Agent request failed.');
    }
    if (data.campaign) {
      const created = data.campaign as Campaign;
      await refreshData('marketing', created.id);
      setActiveCampaignId(created.id);
      setViewStep('recommendations');
    }
    return {
      reply: data.reply as string,
      pendingConfirmation: data.pendingConfirmation as PendingChatAction | undefined,
    };
  }

  async function handleChatConfirm(action: PendingChatAction): Promise<string> {
    if (action.action === 'approve_plan') {
      await handleApprovePlan(action.campaignId);
      return 'Plan approved. Ad copy, landing page, and registration form drafts are ready for review.';
    }

    if (action.action === 'approve_all_drafts') {
      const cmpRes = await fetch(`/api/campaigns/${action.campaignId}`, { cache: 'no-store' });
      const cmpData = (await cmpRes.json()) as { campaign: Campaign };
      const target = cmpData.campaign;
      const ids = [
        ...target.drafts.ads.filter((a) => a.status !== 'approved').map((a) => a.id),
        ...(target.drafts.landingPage && target.drafts.landingPage.status !== 'approved'
          ? [target.drafts.landingPage.id]
          : []),
        ...(target.drafts.registrationForm &&
        target.drafts.registrationForm.status !== 'approved'
          ? [target.drafts.registrationForm.id]
          : []),
      ];

      let approved = 0;
      let blocked = 0;
      for (const assetId of ids) {
        const res = await handleApproveAsset(assetId, action.campaignId);
        if (res.ok) approved++;
        else blocked++;
      }
      setViewStep('drafts');
      return blocked > 0
        ? `Approved ${approved} asset(s). ${blocked} asset(s) failed server compliance checks and remain in draft.`
        : `All ${approved} pending asset(s) passed compliance checks and are approved. You can now launch the campaign.`;
    }

    if (action.action === 'launch_campaign') {
      await handleLaunch(action.campaignId);
      return 'Campaign launched (simulated). All live assets are listed on the Launch screen.';
    }

    return 'Done.';
  }

  const steps: { id: ViewStep; num: string; label: string; enabled: boolean }[] = [
    { id: 'brief', num: '01', label: 'Brief', enabled: true },
    {
      id: 'recommendations',
      num: '02',
      label: 'Recommendations',
      enabled: Boolean(activeCampaign),
    },
    {
      id: 'drafts',
      num: '03',
      label: 'Drafts & Checks',
      enabled: Boolean(
        activeCampaign &&
          (activeCampaign.status === 'drafts' || activeCampaign.status === 'launched')
      ),
    },
    {
      id: 'launch',
      num: '04',
      label: 'Launch',
      enabled: Boolean(
        activeCampaign &&
          (activeCampaign.status === 'drafts' || activeCampaign.status === 'launched')
      ),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="bg-[#13294B] text-white border-b border-[#0E203C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold tracking-tight text-sm sm:text-base truncate">
                  EDMO 360
                </span>
                <span className="text-white/40">/</span>
                <span className="text-xs sm:text-sm text-white/85 truncate">
                  Connected University
                </span>
              </div>
              <div className="text-[11px] text-white/60 hidden sm:block">
                Campaign Planner · Generator: <span className="font-mono">{provider}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Role Switcher */}
            {user && (
              <div className="flex items-center gap-1.5 bg-white/10 border border-white/15 rounded-md px-2.5 py-1.5">
                <UserCheck className="w-3.5 h-3.5 text-white/80 shrink-0" />
                <select
                  aria-label="Active user persona"
                  value={user.role}
                  onChange={(e) => handleSwitchRole(e.target.value as UserRole)}
                  className="bg-transparent text-xs text-white focus:outline-none cursor-pointer"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.role} className="text-[#13294B]">
                      {u.name} — {u.role === 'marketing' ? 'Marketing' : 'Admissions Advisor'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {user?.role === 'marketing' && (
              <>
                <button
                  type="button"
                  onClick={() => setAuditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Audit Log</span>
                  <span className="font-mono text-[11px] bg-white/15 px-1.5 rounded">
                    {auditLogs.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    chatOpen
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Agent Chat</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {loading ? (
          <div className="bg-white border border-[#E2E7EE] rounded-lg p-12 text-center text-sm text-[#64748B]">
            Loading Connected University Campaign Planner...
          </div>
        ) : user?.role !== 'marketing' ? (
          /* Admissions Advisor Blocked Screen */
          <div className="max-w-xl mx-auto mt-10 bg-white border border-[#FECACA] rounded-lg p-8 space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-full bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h1 className="font-serif text-2xl font-medium text-[#13294B]">
                  Campaign Planner Access Restricted
                </h1>
                <p className="text-sm text-[#475569]">
                  Signed in as <strong>{user?.name}</strong> (
                  <span className="font-mono text-xs">{user?.email}</span> · {user?.title}).
                </p>
              </div>
            </div>

            <div className="rounded bg-[#FEF2F2] border border-[#FECACA] p-4 text-sm text-[#991B1B] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                Admissions advisors cannot view, edit, approve, or launch campaigns in the EDMO 360 Campaign Planner. Role enforcement is active in both the interface and every server API endpoint.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleSwitchRole('marketing')}
                className="rounded-md bg-[#13294B] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A63] cursor-pointer"
              >
                Switch to Marketing (Maya Chen)
              </button>
              <button
                type="button"
                onClick={handleProbeForbiddenApi}
                className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#13294B] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Test API 403 enforcement
              </button>
            </div>

            {apiProbeResult && (
              <div className="rounded bg-[#0F172A] text-[#E2E8F0] p-3 font-mono text-xs break-all">
                GET /api/campaigns → {apiProbeResult}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Campaign Switcher + Workflow Stepper */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                {campaigns.length > 0 && (
                  <select
                    aria-label="Select campaign"
                    value={activeCampaignId ?? ''}
                    onChange={(e) => {
                      const id = e.target.value;
                      setActiveCampaignId(id);
                      const chosen = campaigns.find((c) => c.id === id);
                      if (chosen) {
                        setViewStep(
                          chosen.status === 'launched'
                            ? 'launch'
                            : chosen.status === 'drafts'
                              ? 'drafts'
                              : 'recommendations'
                        );
                      }
                    }}
                    className="max-w-xs truncate rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#13294B] focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.brief.title} ({c.status})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveCampaignId(null);
                    setViewStep('brief');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#13294B] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  New brief
                </button>
              </div>

              {/* 4-step sequential workflow navigation */}
              <nav
                aria-label="Campaign workflow steps"
                className="flex flex-wrap items-center gap-1.5 shrink-0"
              >
                {steps.map((step) => {
                  const isActive = viewStep === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      disabled={!step.enabled}
                      onClick={() => setViewStep(step.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-[#13294B] text-white'
                          : step.enabled
                            ? 'bg-white border border-[#E2E7EE] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer'
                            : 'bg-[#F1F5F9] text-[#94A3B8] cursor-not-allowed'
                      }`}
                    >
                      <span className="font-mono text-[11px] opacity-75">{step.num}</span>
                      <span>{step.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Workspace + Optional Docked Chat Panel */}
            <div className="flex flex-col lg:flex-row items-start gap-6">
              <div className="flex-1 min-w-0 w-full">
                {viewStep === 'brief' && (
                  <BriefForm onCreated={handleCreateBrief} submitting={busy} />
                )}

                {viewStep === 'recommendations' && activeCampaign && (
                  <RecommendationsStep
                    key={`${activeCampaign.id}-${activeCampaign.updatedAt}`}
                    campaign={activeCampaign}
                    onUpdateRecommendations={handleUpdateRecommendations}
                    onApprovePlan={() => handleApprovePlan()}
                    busy={busy}
                  />
                )}

                {viewStep === 'drafts' && activeCampaign && (
                  <DraftsStep
                    campaign={activeCampaign}
                    onEditAsset={handleEditAsset}
                    onRegenerateAsset={handleRegenerateAsset}
                    onApproveAsset={(assetId) => handleApproveAsset(assetId)}
                    onGoToLaunch={() => setViewStep('launch')}
                    busyAssetId={busyAssetId}
                  />
                )}

                {viewStep === 'launch' && activeCampaign && (
                  <LaunchStep
                    campaign={activeCampaign}
                    onLaunch={() => handleLaunch()}
                    busy={busy}
                  />
                )}
              </div>

              <ChatPanel
                open={chatOpen}
                activeCampaign={activeCampaign}
                onClose={() => setChatOpen(false)}
                onSendMessage={handleChatSend}
                onConfirmAction={handleChatConfirm}
              />
            </div>
          </div>
        )}
      </main>

      {/* Audit Drawer */}
      <AuditDrawer
        open={auditOpen}
        logs={auditLogs}
        onClose={() => setAuditOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#13294B] text-white px-4 py-2.5 rounded-md shadow-lg text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
