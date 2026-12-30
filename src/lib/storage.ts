import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  AuditAction,
  AuditLogEntry,
  Campaign,
  DemoUser,
  StoreData,
} from './types';

function resolveStorePath(): string {
  if (process.env.EDMO_STORE_PATH) {
    return process.env.EDMO_STORE_PATH;
  }
  if (process.env.VERCEL) {
    return path.join('/tmp', 'edmo-360-store.json');
  }
  return path.join(process.cwd(), 'data', 'edmo-store.json');
}

const EMPTY_STORE: StoreData = {
  campaigns: [],
  auditLogs: [],
};

function ensureStoreFile(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(EMPTY_STORE, null, 2), 'utf-8');
  }
}

export function readStore(): StoreData {
  const filePath = resolveStorePath();
  ensureStoreFile(filePath);
  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    return {
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return { campaigns: [], auditLogs: [] };
  }
}

export function writeStore(data: StoreData): void {
  const filePath = resolveStorePath();
  ensureStoreFile(filePath);
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function listCampaigns(): Campaign[] {
  const store = readStore();
  return [...store.campaigns].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getCampaignById(id: string): Campaign | undefined {
  const store = readStore();
  return store.campaigns.find((c) => c.id === id);
}

export function saveCampaign(campaign: Campaign): Campaign {
  const store = readStore();
  const idx = store.campaigns.findIndex((c) => c.id === campaign.id);
  if (idx >= 0) {
    store.campaigns[idx] = campaign;
  } else {
    store.campaigns.unshift(campaign);
  }
  writeStore(store);
  return campaign;
}

export function appendAuditLog(params: {
  user: DemoUser;
  action: AuditAction;
  campaignId?: string;
  target: string;
  details: string;
}): AuditLogEntry {
  const store = readStore();
  const entry: AuditLogEntry = {
    id: `aud_${crypto.randomBytes(6).toString('hex')}`,
    timestamp: new Date().toISOString(),
    userEmail: params.user.email,
    userName: params.user.name,
    userRole: params.user.role,
    action: params.action,
    campaignId: params.campaignId,
    target: params.target,
    details: params.details,
  };
  store.auditLogs.unshift(entry);
  // Keep latest 500 audit events
  if (store.auditLogs.length > 500) {
    store.auditLogs = store.auditLogs.slice(0, 500);
  }
  writeStore(store);
  return entry;
}

export function listAuditLogs(campaignId?: string): AuditLogEntry[] {
  const store = readStore();
  if (campaignId) {
    return store.auditLogs.filter((entry) => entry.campaignId === campaignId);
  }
  return store.auditLogs;
}
