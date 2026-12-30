import { describe, expect, it } from 'vitest';
import { checkAdCopy, checkLandingPage, checkRegistrationForm } from '@/lib/checks';
import { AdCopyAsset, LandingPageAsset, RegistrationFormAsset } from '@/lib/types';

function makeGoogleAd(overrides: Partial<AdCopyAsset> = {}): AdCopyAsset {
  return {
    id: 'ad_google_search',
    kind: 'ad_copy',
    channel: 'google_search',
    headline: 'Online MBA Live Webinar',
    body: 'Join Connected University on Jan 14. Meet faculty and explore the Online MBA.',
    cta: 'Save Your Spot',
    status: 'draft',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeLandingPage(overrides: Partial<LandingPageAsset> = {}): LandingPageAsset {
  return {
    id: 'lp_main',
    kind: 'landing_page',
    heroHeadline: 'Online MBA Spring Executive Webinar',
    heroSubheadline: 'Meet faculty and learn about the curriculum on Jan 14.',
    bodyCopy: 'Join Connected University for a live overview and Q&A. Contact events@example.edu.',
    highlights: ['Live faculty Q&A', 'Curriculum walkthrough', 'Application checklist'],
    ctaText: 'Reserve Your Seat',
    slug: 'online-mba-webinar-jan-14',
    status: 'draft',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeForm(overrides: Partial<RegistrationFormAsset> = {}): RegistrationFormAsset {
  return {
    id: 'form_main',
    kind: 'registration_form',
    formTitle: 'Register for Online MBA Webinar',
    introText: 'Sign up to receive event access details.',
    submitLabel: 'Complete Registration',
    fields: [
      { id: 'full_name', label: 'Full Name', type: 'text', required: true, included: true },
      { id: 'email', label: 'Email Address', type: 'email', required: true, included: true },
      {
        id: 'email_consent',
        label: 'Email Consent: I agree to receive event reminders and emails.',
        type: 'consent',
        required: true,
        included: true,
      },
    ],
    status: 'draft',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Step 4 compliance checks', () => {
  it('blocks Google Search ad when headline exceeds 30 characters', () => {
    const ad = makeGoogleAd({
      headline: 'Connected University Online MBA Info Session', // 44 chars
    });
    const res = checkAdCopy(ad);
    expect(res.passed).toBe(false);
    expect(res.violations.some((v) => v.code === 'CHAR_LIMIT' && v.field === 'headline')).toBe(
      true
    );
  });

  it('blocks Google Search ad when description exceeds 90 characters', () => {
    const ad = makeGoogleAd({
      body: 'Join Connected University for our comprehensive Online MBA webinar where you can meet all faculty and review every course in detail.',
    });
    const res = checkAdCopy(ad);
    expect(res.passed).toBe(false);
    expect(res.violations.some((v) => v.code === 'CHAR_LIMIT' && v.field === 'body')).toBe(true);
  });

  it('blocks ad copy that promises guaranteed admission', () => {
    const ad = makeGoogleAd({
      headline: 'Guaranteed Admission MBA',
      body: 'Attend our session for guaranteed acceptance into Connected University.',
    });
    const res = checkAdCopy(ad);
    expect(res.passed).toBe(false);
    expect(res.violations.some((v) => v.code === 'OUTCOME_PROMISE')).toBe(true);
  });

  it('blocks landing page that promises guaranteed job or salary outcomes', () => {
    const lp = makeLandingPage({
      bodyCopy:
        'Enroll in our Online MBA for 100% job placement and a guaranteed salary raise upon graduation.',
    });
    const res = checkLandingPage(lp);
    expect(res.passed).toBe(false);
    expect(res.violations.some((v) => v.code === 'OUTCOME_PROMISE')).toBe(true);
  });

  it('blocks registration form when email-consent field is missing or excluded', () => {
    const form = makeForm({
      fields: [
        { id: 'full_name', label: 'Full Name', type: 'text', required: true, included: true },
        { id: 'email', label: 'Email Address', type: 'email', required: true, included: true },
        {
          id: 'email_consent',
          label: 'Email Consent: I agree to receive emails.',
          type: 'consent',
          required: true,
          included: false,
        },
      ],
    });
    const res = checkRegistrationForm(form);
    expect(res.passed).toBe(false);
    expect(res.violations.some((v) => v.code === 'MISSING_EMAIL_CONSENT')).toBe(true);
  });

  it('passes compliant ad copy, landing page, and registration form', () => {
    expect(checkAdCopy(makeGoogleAd()).passed).toBe(true);
    expect(checkLandingPage(makeLandingPage()).passed).toBe(true);
    expect(checkRegistrationForm(makeForm()).passed).toBe(true);
  });
});
