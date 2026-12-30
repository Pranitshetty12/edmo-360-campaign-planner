export type UserRole = 'marketing' | 'admissions';

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  title: string;
  role: UserRole;
  department: string;
}

export const DEMO_USERS: Record<UserRole, DemoUser> = {
  marketing: {
    id: 'usr_maya_chen',
    name: 'Maya Chen',
    email: 'maya.chen@example.edu',
    title: 'Director of Enrollment Marketing',
    role: 'marketing',
    department: 'University Marketing',
  },
  admissions: {
    id: 'usr_david_okafor',
    name: 'David Okafor',
    email: 'david.okafor@example.edu',
    title: 'Senior Admissions Advisor',
    role: 'admissions',
    department: 'Office of Admissions',
  },
};

export type EventType =
  | 'Webinar'
  | 'Open House'
  | 'Info Session'
  | 'Campus Tour'
  | 'Application Workshop';

export type ChannelType =
  | 'meta'
  | 'linkedin'
  | 'google_search'
  | 'retargeting'
  | 'organic'
  | 'email';

export interface ChannelMeta {
  id: ChannelType;
  label: string;
  shortLabel: string;
  paid: boolean;
  defaultCpr: number; // Cost per registration in USD
  headlineLimit: number;
  bodyLimit: number;
  headlineLabel: string;
  bodyLabel: string;
}

export const CHANNEL_CATALOG: Record<ChannelType, ChannelMeta> = {
  google_search: {
    id: 'google_search',
    label: 'Google Search',
    shortLabel: 'Google',
    paid: true,
    defaultCpr: 45,
    headlineLimit: 30,
    bodyLimit: 90,
    headlineLabel: 'Headline (max 30 chars)',
    bodyLabel: 'Description (max 90 chars)',
  },
  meta: {
    id: 'meta',
    label: 'Meta (Facebook & Instagram)',
    shortLabel: 'Meta',
    paid: true,
    defaultCpr: 35,
    headlineLimit: 40,
    bodyLimit: 125,
    headlineLabel: 'Headline (max 40 chars)',
    bodyLabel: 'Primary text (max 125 chars)',
  },
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn Sponsored Content',
    shortLabel: 'LinkedIn',
    paid: true,
    defaultCpr: 60,
    headlineLimit: 70,
    bodyLimit: 150,
    headlineLabel: 'Headline (max 70 chars)',
    bodyLabel: 'Introductory text (max 150 chars)',
  },
  retargeting: {
    id: 'retargeting',
    label: 'Cross-Web Retargeting',
    shortLabel: 'Retargeting',
    paid: true,
    defaultCpr: 25,
    headlineLimit: 40,
    bodyLimit: 90,
    headlineLabel: 'Banner headline (max 40 chars)',
    bodyLabel: 'Banner copy (max 90 chars)',
  },
  organic: {
    id: 'organic',
    label: 'Organic Social & Campus Channels',
    shortLabel: 'Organic',
    paid: false,
    defaultCpr: 12,
    headlineLimit: 80,
    bodyLimit: 240,
    headlineLabel: 'Post hook (max 80 chars)',
    bodyLabel: 'Post body (max 240 chars)',
  },
  email: {
    id: 'email',
    label: 'Prospective Student Email Nurture',
    shortLabel: 'Email',
    paid: false,
    defaultCpr: 8,
    headlineLimit: 60,
    bodyLimit: 450,
    headlineLabel: 'Subject line (max 60 chars)',
    bodyLabel: 'Email body (max 450 chars)',
  },
};

export interface EventBrief {
  eventType: EventType;
  program: string;
  title: string;
  dateTime: string; // ISO or readable datetime string e.g. "2026-01-14T18:00"
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface CampaignRecommendation {
  id: string;
  channel: ChannelType;
  audience: string;
  reason: string;
  budget: number;
  costPerRegistration: number;
  estimatedRegistrations: number;
  selected: boolean;
}

export type AssetStatus = 'draft' | 'approved';

export interface CheckViolation {
  code: 'CHAR_LIMIT' | 'OUTCOME_PROMISE' | 'MISSING_EMAIL_CONSENT';
  field: string;
  message: string;
}

export interface CheckResult {
  passed: boolean;
  violations: CheckViolation[];
}

export interface AdCopyAsset {
  id: string;
  kind: 'ad_copy';
  channel: ChannelType;
  headline: string;
  body: string;
  cta: string;
  status: AssetStatus;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface LandingPageAsset {
  id: string;
  kind: 'landing_page';
  heroHeadline: string;
  heroSubheadline: string;
  bodyCopy: string;
  highlights: string[];
  ctaText: string;
  slug: string;
  status: AssetStatus;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface RegistrationFormField {
  id: string;
  label: string;
  type: 'text' | 'email' | 'select' | 'tel' | 'consent';
  required: boolean;
  included: boolean;
}

export interface RegistrationFormAsset {
  id: string;
  kind: 'registration_form';
  formTitle: string;
  introText: string;
  submitLabel: string;
  fields: RegistrationFormField[];
  status: AssetStatus;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
}

export type CampaignStatus = 'recommendations' | 'drafts' | 'launched';

export interface LiveDeploymentItem {
  id: string;
  assetType: 'ad_copy' | 'landing_page' | 'registration_form';
  label: string;
  channel?: ChannelType;
  liveId: string;
  destinationUrl: string;
  budget?: number;
  estimatedRegistrations?: number;
  status: 'live';
}

export interface LaunchSummary {
  launchedAt: string;
  launchedBy: string;
  totalBudget: number;
  projectedRegistrations: number;
  items: LiveDeploymentItem[];
}

export interface Campaign {
  id: string;
  institution: string;
  status: CampaignStatus;
  generatorProvider: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  brief: EventBrief;
  recommendations: CampaignRecommendation[];
  planApprovedAt?: string;
  planApprovedBy?: string;
  drafts: {
    ads: AdCopyAsset[];
    landingPage: LandingPageAsset | null;
    registrationForm: RegistrationFormAsset | null;
  };
  launch: LaunchSummary | null;
}

export type AuditAction =
  | 'campaign.created'
  | 'brief.updated'
  | 'recommendations.updated'
  | 'plan.approved'
  | 'asset.edited'
  | 'asset.regenerated'
  | 'asset.approved'
  | 'asset.approval_blocked'
  | 'campaign.launched'
  | 'access.denied';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userEmail: string;
  userName: string;
  userRole: UserRole;
  action: AuditAction;
  campaignId?: string;
  target: string;
  details: string;
}

export interface StoreData {
  campaigns: Campaign[];
  auditLogs: AuditLogEntry[];
}
