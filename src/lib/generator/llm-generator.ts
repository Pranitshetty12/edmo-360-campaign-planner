import { CHANNEL_CATALOG, ChannelType, EventBrief } from '../types';
import {
  ChatIntent,
  GeneratedAdCopy,
  GeneratedLandingPage,
  GeneratedRecommendation,
  GeneratedRegistrationForm,
  TextGenerator,
} from './interface';
import { TemplateTextGenerator } from './template-generator';

/**
 * Optional LLM-backed implementation of TextGenerator.
 * Reads OPENAI_API_KEY or GEMINI_API_KEY from environment variables (never committed).
 * Safely falls back to TemplateTextGenerator if the API call fails or returns invalid JSON.
 */
export class LlmTextGenerator implements TextGenerator {
  readonly providerName: string;
  private readonly fallback = new TemplateTextGenerator();
  private readonly openaiKey?: string;
  private readonly geminiKey?: string;

  constructor() {
    this.openaiKey = process.env.OPENAI_API_KEY;
    this.geminiKey = process.env.GEMINI_API_KEY;
    this.providerName = this.openaiKey
      ? 'llm-openai'
      : this.geminiKey
        ? 'llm-gemini'
        : 'template-offline-v1';
  }

  private async requestJson<T>(systemPrompt: string, userPrompt: string): Promise<T | null> {
    try {
      if (this.openaiKey) {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.openaiKey}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
            response_format: { type: 'json_object' },
            temperature: 0.4,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = data.choices?.[0]?.message?.content;
        return content ? (JSON.parse(content) as T) : null;
      }

      if (this.geminiKey) {
        const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(this.geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
                },
              ],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.4,
              },
            }),
            signal: AbortSignal.timeout(12000),
          }
        );
        if (!res.ok) return null;
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
        return content ? (JSON.parse(content) as T) : null;
      }

      return null;
    } catch {
      return null;
    }
  }

  async generateRecommendations(brief: EventBrief): Promise<GeneratedRecommendation[]> {
    // Channel budget math and CPR are deterministic; LLM can refine audience & reason if configured
    const base = await this.fallback.generateRecommendations(brief);
    const llm = await this.requestJson<{
      updates?: { channel: ChannelType; audience: string; reason: string }[];
    }>(
      'You are an admissions marketing strategist for Connected University (fictional, use example.edu). Return strict JSON with an "updates" array of {channel, audience, reason}. Never promise admission or career outcomes.',
      `Event brief: ${JSON.stringify(brief)}\nChannels: ${base.map((b) => b.channel).join(', ')}`
    );

    if (!llm?.updates || !Array.isArray(llm.updates)) {
      return base;
    }

    return base.map((item) => {
      const match = llm.updates?.find((u) => u.channel === item.channel);
      if (!match) return item;
      return {
        ...item,
        audience: match.audience || item.audience,
        reason: match.reason || item.reason,
      };
    });
  }

  async generateAdCopy(
    brief: EventBrief,
    channel: ChannelType,
    variant = 0
  ): Promise<GeneratedAdCopy> {
    const meta = CHANNEL_CATALOG[channel];
    const llm = await this.requestJson<GeneratedAdCopy>(
      `You write compliant higher-ed ad copy for Connected University (example.edu). Return strict JSON: {"headline": string, "body": string, "cta": string}. Strictly obey headline <= ${meta.headlineLimit} chars and body <= ${meta.bodyLimit} chars. Never promise admission, acceptance, scholarships, or job/salary outcomes.`,
      `Brief: ${JSON.stringify(brief)}\nChannel: ${meta.label}\nVariation seed: ${variant}`
    );

    if (
      llm &&
      typeof llm.headline === 'string' &&
      typeof llm.body === 'string' &&
      typeof llm.cta === 'string' &&
      llm.headline.length <= meta.headlineLimit &&
      llm.body.length <= meta.bodyLimit
    ) {
      return llm;
    }

    return this.fallback.generateAdCopy(brief, channel, variant);
  }

  async generateLandingPage(brief: EventBrief, variant = 0): Promise<GeneratedLandingPage> {
    const llm = await this.requestJson<GeneratedLandingPage>(
      'You write landing page copy for Connected University (example.edu). Return strict JSON: {"heroHeadline", "heroSubheadline", "bodyCopy", "highlights": string[3], "ctaText", "slug"}. Never promise admission or career outcomes.',
      `Brief: ${JSON.stringify(brief)}\nVariation seed: ${variant}`
    );

    if (
      llm &&
      typeof llm.heroHeadline === 'string' &&
      typeof llm.bodyCopy === 'string' &&
      Array.isArray(llm.highlights) &&
      llm.highlights.length > 0
    ) {
      return llm;
    }

    return this.fallback.generateLandingPage(brief, variant);
  }

  async generateRegistrationForm(
    brief: EventBrief,
    variant = 0
  ): Promise<GeneratedRegistrationForm> {
    return this.fallback.generateRegistrationForm(brief, variant);
  }

  async parseChatPrompt(message: string): Promise<ChatIntent> {
    return this.fallback.parseChatPrompt(message);
  }
}
