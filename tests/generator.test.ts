import { afterEach, describe, expect, it } from 'vitest';
import { checkAdCopy, checkLandingPage, checkRegistrationForm } from '@/lib/checks';
import { getTextGenerator, LlmTextGenerator, TemplateTextGenerator } from '@/lib/generator';
import { CHANNEL_CATALOG, ChannelType, EventBrief } from '@/lib/types';

const BRIEF: EventBrief = {
  eventType: 'Webinar',
  program: 'Online MBA',
  title: 'Online MBA Spring Executive Webinar',
  dateTime: '2027-01-14T18:00',
  audience: 'Working professionals',
  registrationGoal: 140,
  paidBudget: 4000,
};

afterEach(() => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.EDMO_FORCE_TEMPLATE;
});

describe('TextGenerator interface and implementations', () => {
  it('defaults to TemplateTextGenerator when no LLM key is configured', () => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const gen = getTextGenerator();
    expect(gen).toBeInstanceOf(TemplateTextGenerator);
    expect(gen.providerName).toBe('template-offline-v1');
  });

  it('selects LlmTextGenerator when an LLM API key env var is present', () => {
    process.env.OPENAI_API_KEY = 'sk-test-placeholder-only';
    const gen = getTextGenerator();
    expect(gen).toBeInstanceOf(LlmTextGenerator);
    expect(gen.providerName).toBe('llm-openai');
  });

  it('generates compliant copy within limits for every channel offline', async () => {
    const gen = new TemplateTextGenerator();
    const channels = Object.keys(CHANNEL_CATALOG) as ChannelType[];

    for (const channel of channels) {
      const draft = await gen.generateAdCopy(BRIEF, channel, 0);
      const check = checkAdCopy({
        id: `ad_${channel}`,
        kind: 'ad_copy',
        channel,
        ...draft,
        status: 'draft',
        updatedAt: new Date().toISOString(),
      });
      expect(check.passed).toBe(true);
    }

    const lp = await gen.generateLandingPage(BRIEF, 0);
    expect(
      checkLandingPage({
        id: 'lp_main',
        kind: 'landing_page',
        ...lp,
        status: 'draft',
        updatedAt: new Date().toISOString(),
      }).passed
    ).toBe(true);

    const form = await gen.generateRegistrationForm(BRIEF, 0);
    expect(
      checkRegistrationForm({
        id: 'form_main',
        kind: 'registration_form',
        ...form,
        status: 'draft',
        updatedAt: new Date().toISOString(),
      }).passed
    ).toBe(true);
  });

  it('parses plain-language chat brief prompt accurately', async () => {
    const gen = new TemplateTextGenerator();
    const intent = await gen.parseChatPrompt(
      'Plan a webinar for the Online MBA on Jan 14 with $4,000'
    );
    expect(intent.type).toBe('create_brief');
    if (intent.type === 'create_brief') {
      expect(intent.brief.eventType).toBe('Webinar');
      expect(intent.brief.program).toBe('Online MBA');
      expect(intent.brief.paidBudget).toBe(4000);
      expect(intent.brief.dateTime).toContain('-01-14');
    }
  });
});
