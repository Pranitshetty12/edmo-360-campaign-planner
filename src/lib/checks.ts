import {
  AdCopyAsset,
  CHANNEL_CATALOG,
  CheckResult,
  CheckViolation,
  LandingPageAsset,
  RegistrationFormAsset,
} from './types';

/**
 * Compliance patterns that block promises of admission, scholarships, or guaranteed career/salary outcomes.
 * Enforced on the server before any asset can transition to "approved".
 */
const PROHIBITED_PROMISE_PATTERNS: { pattern: RegExp; reason: string }[] = [
  {
    pattern: /\b(guarantee[ds]?|assured|certain|automatic|instant)\s+(admission|acceptance|entry|enrollment|spot|seat)\b/i,
    reason: 'Promises guaranteed or automatic admission/acceptance',
  },
  {
    pattern: /\b(admission|acceptance|entry)\s+(is\s+)?(guarantee[ds]?|assured|certain)\b/i,
    reason: 'Promises guaranteed admission or acceptance',
  },
  {
    pattern: /\b(you\s+will\s+be\s+admitted|will\s+get\s+(you\s+)?admitted|get\s+accepted\s+guaranteed)\b/i,
    reason: 'Promises admission outcome to prospective students',
  },
  {
    pattern: /\b(guarantee[ds]?|promised|assured|100%)\s+(job|employment|placement|career|salary|raise|promotion|outcome[s]?)\b/i,
    reason: 'Promises guaranteed employment, placement, salary, or career outcomes',
  },
  {
    pattern: /\b(job|placement|career|salary|outcome[s]?)\s+(is|are)\s+(guarantee[ds]?|assured|promised)\b/i,
    reason: 'Promises guaranteed career or placement outcomes',
  },
  {
    pattern: /\b(100%\s+admission|100%\s+acceptance|100%\s+job\s+placement|guaranteed\s+scholarship|guaranteed\s+funding)\b/i,
    reason: 'Makes prohibited 100% admission, placement, or funding guarantee',
  },
];

export function findOutcomePromises(text: string): string[] {
  const reasons: string[] = [];
  for (const rule of PROHIBITED_PROMISE_PATTERNS) {
    if (rule.pattern.test(text)) {
      reasons.push(rule.reason);
    }
  }
  return reasons;
}

export function checkAdCopy(ad: AdCopyAsset): CheckResult {
  const violations: CheckViolation[] = [];
  const meta = CHANNEL_CATALOG[ad.channel];

  if (!ad.headline.trim()) {
    violations.push({
      code: 'CHAR_LIMIT',
      field: 'headline',
      message: `${meta.label} headline cannot be empty.`,
    });
  } else if (ad.headline.length > meta.headlineLimit) {
    violations.push({
      code: 'CHAR_LIMIT',
      field: 'headline',
      message: `${meta.label} headline is ${ad.headline.length} characters (limit: ${meta.headlineLimit}).`,
    });
  }

  if (!ad.body.trim()) {
    violations.push({
      code: 'CHAR_LIMIT',
      field: 'body',
      message: `${meta.label} description/body cannot be empty.`,
    });
  } else if (ad.body.length > meta.bodyLimit) {
    violations.push({
      code: 'CHAR_LIMIT',
      field: 'body',
      message: `${meta.label} description/body is ${ad.body.length} characters (limit: ${meta.bodyLimit}).`,
    });
  }

  for (const [field, value] of [
    ['headline', ad.headline],
    ['body', ad.body],
    ['cta', ad.cta],
  ] as const) {
    const hits = findOutcomePromises(value);
    for (const reason of hits) {
      violations.push({
        code: 'OUTCOME_PROMISE',
        field,
        message: `Policy violation in ${field}: ${reason}.`,
      });
    }
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}

export function checkLandingPage(page: LandingPageAsset): CheckResult {
  const violations: CheckViolation[] = [];

  const fieldsToScan: [string, string][] = [
    ['heroHeadline', page.heroHeadline],
    ['heroSubheadline', page.heroSubheadline],
    ['bodyCopy', page.bodyCopy],
    ['ctaText', page.ctaText],
    ...page.highlights.map((item, idx): [string, string] => [`highlights[${idx}]`, item]),
  ];

  for (const [field, value] of fieldsToScan) {
    const hits = findOutcomePromises(value);
    for (const reason of hits) {
      violations.push({
        code: 'OUTCOME_PROMISE',
        field,
        message: `Policy violation in ${field}: ${reason}.`,
      });
    }
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}

export function checkRegistrationForm(form: RegistrationFormAsset): CheckResult {
  const violations: CheckViolation[] = [];

  const hasEmailConsent = form.fields.some(
    (field) =>
      field.included &&
      (field.type === 'consent' || field.id === 'email_consent') &&
      /email|consent|opt[- ]?in|communication/i.test(field.label)
  );

  if (!hasEmailConsent) {
    violations.push({
      code: 'MISSING_EMAIL_CONSENT',
      field: 'fields',
      message:
        'Registration form must include an active email-consent field before approval.',
    });
  }

  const textFields: [string, string][] = [
    ['formTitle', form.formTitle],
    ['introText', form.introText],
    ['submitLabel', form.submitLabel],
    ...form.fields
      .filter((f) => f.included)
      .map((f): [string, string] => [`field:${f.id}`, f.label]),
  ];

  for (const [field, value] of textFields) {
    const hits = findOutcomePromises(value);
    for (const reason of hits) {
      violations.push({
        code: 'OUTCOME_PROMISE',
        field,
        message: `Policy violation in ${field}: ${reason}.`,
      });
    }
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}
